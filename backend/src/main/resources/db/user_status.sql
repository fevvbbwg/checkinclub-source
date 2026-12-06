-- Required by the admin integration when upgrading an existing users table.
ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(255) NOT NULL DEFAULT 'ACTIVE';
