-- Authenticated Firebase UIDs are private to the admin inbox; old reports remain anonymous.
CREATE TABLE IF NOT EXISTS report_identity (id TEXT PRIMARY KEY REFERENCES report(id) ON DELETE CASCADE,uid TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS report_identity_uid ON report_identity(uid);
