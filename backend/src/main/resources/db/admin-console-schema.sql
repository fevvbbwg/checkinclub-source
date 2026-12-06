CREATE TABLE IF NOT EXISTS admin_console_records (
    record_id BIGSERIAL PRIMARY KEY,
    record_type VARCHAR(40) NOT NULL,
    title VARCHAR(250) NOT NULL,
    content TEXT,
    status VARCHAR(40) NOT NULL DEFAULT 'OPEN',
    priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
    assignee VARCHAR(120),
    related_id BIGINT,
    actor_name VARCHAR(120),
    metadata TEXT,
    resolution_at TIMESTAMP WITHOUT TIME ZONE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE admin_console_records ADD COLUMN IF NOT EXISTS resolution_at TIMESTAMP WITHOUT TIME ZONE;
CREATE INDEX IF NOT EXISTS idx_admin_record_type_created ON admin_console_records (record_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_record_type_status ON admin_console_records (record_type, status);
