CREATE INDEX scheduled_time_idx ON scheduled_checks(scheduled_at);
CREATE INDEX scheduled_pending_idx ON scheduled_checks(scheduled_at) WHERE processing_status = 'PENDING';
CREATE INDEX job_outbox_dispatched_idx ON job_outbox(dispatched_at) WHERE dispatch_status = 'DISPATCHED';
CREATE INDEX schedule_windows_end_idx ON monitor_schedule_windows(ended_at) WHERE ended_at IS NOT NULL;
