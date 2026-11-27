CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE INDEX auth_sessions_user_idx ON auth_sessions(user_id);
CREATE INDEX auth_sessions_expiry_idx ON auth_sessions(expires_at);

CREATE TABLE monitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  target_url text NOT NULL CHECK (char_length(target_url) <= 2048),
  http_method text NOT NULL DEFAULT 'GET' CHECK (http_method IN ('GET', 'HEAD')),
  interval_seconds integer NOT NULL DEFAULT 60 CHECK (interval_seconds IN (30, 60, 300, 600, 900)),
  timeout_ms integer NOT NULL DEFAULT 10000 CHECK (timeout_ms BETWEEN 1000 AND 30000),
  expected_status_min smallint NOT NULL DEFAULT 200 CHECK (expected_status_min BETWEEN 100 AND 599),
  expected_status_max smallint NOT NULL DEFAULT 299 CHECK (expected_status_max BETWEEN expected_status_min AND 599),
  latency_threshold_ms integer CHECK (latency_threshold_ms BETWEEN 1 AND timeout_ms),
  failure_threshold smallint NOT NULL DEFAULT 2 CHECK (failure_threshold BETWEEN 1 AND 10),
  recovery_threshold smallint NOT NULL DEFAULT 2 CHECK (recovery_threshold BETWEEN 1 AND 10),
  consecutive_failures integer NOT NULL DEFAULT 0 CHECK (consecutive_failures >= 0),
  consecutive_successes integer NOT NULL DEFAULT 0 CHECK (consecutive_successes >= 0),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'UP', 'DEGRADED', 'DOWN', 'PAUSED')),
  configuration_version integer NOT NULL DEFAULT 1,
  last_checked_at timestamptz,
  last_applied_scheduled_at timestamptz,
  next_check_at timestamptz DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id),
  CHECK (is_active = (status <> 'PAUSED')),
  CHECK (is_active = (next_check_at IS NOT NULL)),
  CHECK (archived_at IS NULL OR NOT is_active)
);

CREATE INDEX monitors_user_idx ON monitors(user_id, created_at DESC) WHERE archived_at IS NULL;
CREATE INDEX monitors_due_idx ON monitors(next_check_at) WHERE is_active AND archived_at IS NULL;
