ALTER TABLE monitors ADD COLUMN first_failure_at timestamptz;

CREATE TABLE scheduled_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  monitor_id uuid NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  scheduled_at timestamptz NOT NULL,
  configuration_version integer NOT NULL,
  trigger text NOT NULL CHECK (trigger IN ('SCHEDULED', 'MANUAL')),
  dispatch_status text NOT NULL DEFAULT 'PENDING' CHECK (dispatch_status IN ('PENDING', 'DISPATCHED')),
  processing_status text NOT NULL DEFAULT 'PENDING' CHECK (processing_status IN ('PENDING', 'COMPLETE', 'SKIPPED', 'FAILED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  UNIQUE (monitor_id, scheduled_at),
  UNIQUE (id, monitor_id)
);

CREATE INDEX scheduled_monitor_time_idx ON scheduled_checks(monitor_id, scheduled_at DESC);
CREATE INDEX scheduled_manual_idx ON scheduled_checks(monitor_id, created_at DESC) WHERE trigger = 'MANUAL';

CREATE TABLE check_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scheduled_check_id uuid NOT NULL UNIQUE,
  monitor_id uuid NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  scheduled_at timestamptz NOT NULL,
  started_at timestamptz NOT NULL,
  completed_at timestamptz NOT NULL,
  response_time_ms integer CHECK (response_time_ms >= 0),
  http_status smallint CHECK (http_status BETWEEN 100 AND 599),
  outcome text NOT NULL CHECK (outcome IN (
    'UP', 'DEGRADED', 'DOWN', 'TIMEOUT', 'NETWORK_ERROR', 'DNS_ERROR', 'TLS_ERROR',
    'UNEXPECTED_STATUS', 'BLOCKED_TARGET', 'INTERNAL_ERROR'
  )),
  failure_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (scheduled_check_id, monitor_id) REFERENCES scheduled_checks(id, monitor_id) ON DELETE CASCADE
);

CREATE INDEX results_monitor_time_idx ON check_results(monitor_id, scheduled_at DESC);

CREATE TABLE incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  monitor_id uuid NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
  title text NOT NULL,
  status text NOT NULL CHECK (status IN ('OPEN', 'ACKNOWLEDGED', 'RESOLVED')),
  failure_reason text NOT NULL,
  first_failure_at timestamptz NOT NULL,
  detected_at timestamptz NOT NULL,
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  resolution_reason text CHECK (resolution_reason IN ('RECOVERED', 'MONITOR_ARCHIVED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'RESOLVED') = (resolved_at IS NOT NULL)),
  CHECK ((resolved_at IS NULL) = (resolution_reason IS NULL)),
  CHECK (first_failure_at <= detected_at AND (resolved_at IS NULL OR detected_at <= resolved_at))
);

CREATE UNIQUE INDEX incidents_one_active_idx ON incidents(monitor_id) WHERE status IN ('OPEN', 'ACKNOWLEDGED');
CREATE INDEX incidents_monitor_history_idx ON incidents(monitor_id, detected_at DESC);
CREATE INDEX incidents_status_idx ON incidents(status, detected_at DESC);

CREATE TABLE incident_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('OPENED', 'ACKNOWLEDGED', 'NOTE', 'RECOVERED', 'MONITOR_ARCHIVED')),
  message text NOT NULL,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX incident_events_timeline_idx ON incident_events(incident_id, created_at, id);

CREATE TABLE notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  outage_alerts_enabled boolean NOT NULL DEFAULT true,
  recovery_alerts_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  incident_id uuid REFERENCES incidents(id) ON DELETE CASCADE,
  event_key text NOT NULL UNIQUE,
  notification_type text NOT NULL CHECK (notification_type IN ('OUTAGE', 'RECOVERY', 'TEST')),
  channel text NOT NULL DEFAULT 'EMAIL' CHECK (channel = 'EMAIL'),
  recipient text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SENT', 'FAILED', 'SKIPPED')),
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  failure_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_history_idx ON notifications(user_id, created_at DESC);
CREATE INDEX notifications_status_idx ON notifications(status, created_at);

CREATE TABLE job_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL CHECK (event_type IN ('MONITOR_CHECK', 'SEND_NOTIFICATION')),
  entity_id uuid NOT NULL,
  payload jsonb NOT NULL,
  dispatch_status text NOT NULL DEFAULT 'PENDING' CHECK (dispatch_status IN ('PENDING', 'DISPATCHED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  dispatched_at timestamptz,
  UNIQUE (event_type, entity_id)
);

CREATE INDEX job_outbox_pending_idx ON job_outbox(created_at) WHERE dispatch_status = 'PENDING';
