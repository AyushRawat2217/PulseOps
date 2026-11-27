ALTER TABLE monitors ADD COLUMN is_synthetic boolean NOT NULL DEFAULT false;
ALTER TABLE monitors ADD COLUMN fixture_scenario text CHECK (fixture_scenario IN ('HEALTHY', 'SLOW', 'HTTP_500', 'HTTP_503', 'TIMEOUT', 'TEMPORARY_OUTAGE', 'RECOVERED'));
ALTER TABLE monitors ADD COLUMN fixture_changed_at timestamptz;
ALTER TABLE monitors ADD CONSTRAINT monitor_fixture_configuration CHECK (
  is_synthetic = (fixture_scenario IS NOT NULL) AND is_synthetic = (fixture_changed_at IS NOT NULL)
);
CREATE UNIQUE INDEX one_fixture_per_user_idx ON monitors(user_id) WHERE is_synthetic AND archived_at IS NULL;

CREATE TABLE monitor_schedule_windows (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  monitor_id uuid NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  interval_seconds integer NOT NULL CHECK (interval_seconds > 0),
  started_at timestamptz NOT NULL,
  ended_at timestamptz CHECK (ended_at >= started_at)
);

CREATE INDEX monitor_schedule_history_idx ON monitor_schedule_windows(monitor_id, started_at DESC);
CREATE UNIQUE INDEX one_current_schedule_idx ON monitor_schedule_windows(monitor_id) WHERE ended_at IS NULL;

INSERT INTO monitor_schedule_windows(monitor_id, interval_seconds, started_at)
SELECT id, interval_seconds, now() FROM monitors WHERE is_active;

CREATE FUNCTION maintain_monitor_schedule_windows() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  boundary timestamptz := clock_timestamp();
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.is_active = NEW.is_active AND OLD.configuration_version = NEW.configuration_version THEN
      RETURN NEW;
    END IF;
    UPDATE monitor_schedule_windows SET ended_at = boundary
    WHERE monitor_id = NEW.id AND ended_at IS NULL;
  END IF;
  IF NEW.is_active THEN
    INSERT INTO monitor_schedule_windows(monitor_id, interval_seconds, started_at)
    VALUES (NEW.id, NEW.interval_seconds, boundary);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER monitor_schedule_window_trigger
  AFTER INSERT OR UPDATE OF is_active, configuration_version ON monitors
  FOR EACH ROW EXECUTE FUNCTION maintain_monitor_schedule_windows();

CREATE TABLE status_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  slug text NOT NULL UNIQUE CHECK (char_length(slug) BETWEEN 3 AND 64 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);

CREATE INDEX status_pages_owner_idx ON status_pages(user_id, created_at DESC);

CREATE TABLE status_page_monitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status_page_id uuid NOT NULL,
  user_id uuid NOT NULL,
  monitor_id uuid NOT NULL,
  public_name text NOT NULL CHECK (char_length(public_name) BETWEEN 1 AND 100),
  display_order smallint NOT NULL CHECK (display_order >= 0),
  UNIQUE (status_page_id, monitor_id),
  FOREIGN KEY (status_page_id, user_id) REFERENCES status_pages(id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (monitor_id, user_id) REFERENCES monitors(id, user_id) ON DELETE CASCADE
);

CREATE INDEX status_page_monitors_monitor_idx ON status_page_monitors(monitor_id);
