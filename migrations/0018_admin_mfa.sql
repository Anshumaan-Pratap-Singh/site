-- Admin Panel second factor (Google Authenticator / TOTP) and recovery codes.
-- The Worker also creates these tables on first use (worker/admin-mfa.mjs).
CREATE TABLE IF NOT EXISTS admin_mfa(
  uid TEXT PRIMARY KEY,
  secret TEXT,
  pending_secret TEXT,
  pending_expires INTEGER NOT NULL DEFAULT 0,
  enabled_at INTEGER,
  last_step INTEGER NOT NULL DEFAULT 0,
  recovery TEXT NOT NULL DEFAULT '[]',
  failures INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS admin_mfa_sessions(
  token_hash TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_mfa_sessions_uid ON admin_mfa_sessions(uid);
