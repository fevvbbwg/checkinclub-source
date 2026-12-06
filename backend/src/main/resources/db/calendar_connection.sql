CREATE TABLE IF NOT EXISTS calendar_connection (
    calendar_connection_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    provider VARCHAR(20) NOT NULL DEFAULT 'GOOGLE',
    google_email VARCHAR(255),
    refresh_token TEXT NOT NULL,
    last_synced_at TIMESTAMP,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP,
    updated_at TIMESTAMP,
    CONSTRAINT fk_calendar_connection_user
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_calendar_connection_status
    ON calendar_connection (status);

ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS google_subject VARCHAR(255);
ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS connection_version VARCHAR(36) NOT NULL
    DEFAULT md5(random()::text || clock_timestamp()::text);
ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS account_version VARCHAR(36) NOT NULL
    DEFAULT md5(random()::text || clock_timestamp()::text);
ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS write_granted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS auto_register_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS app_calendar_id VARCHAR(255);
ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS calendar_creation_started BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS last_sync_attempt_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS sync_lease_until TIMESTAMP WITH TIME ZONE;
ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS export_lease_until TIMESTAMP WITH TIME ZONE;
ALTER TABLE calendar_connection ADD COLUMN IF NOT EXISTS latest_summary JSONB;

CREATE TABLE IF NOT EXISTS calendar_oauth_request (
    nonce VARCHAR(36) PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    code_verifier TEXT NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    allow_writes BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS calendar_schedule (
    id BIGSERIAL PRIMARY KEY,
    action_id BIGINT NOT NULL REFERENCES actions(action_id) ON DELETE CASCADE,
    starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
    ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
    event_id VARCHAR(40) NOT NULL UNIQUE,
    calendar_id VARCHAR(255),
    account_version VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    desired_present BOOLEAN NOT NULL DEFAULT TRUE,
    revision INTEGER NOT NULL DEFAULT 0,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    next_attempt_at TIMESTAMP WITH TIME ZONE,
    lease_until TIMESTAMP WITH TIME ZONE,
    lease_token VARCHAR(255),
    last_error VARCHAR(200),
    created_at TIMESTAMP,
    updated_at TIMESTAMP,
    CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_calendar_schedule_queue ON calendar_schedule(status, next_attempt_at);
