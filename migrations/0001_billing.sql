CREATE TABLE IF NOT EXISTS customers (uid TEXT PRIMARY KEY, stripe_customer TEXT UNIQUE NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS entitlements (uid TEXT PRIMARY KEY, active INTEGER NOT NULL CHECK(active IN (0,1)), status TEXT NOT NULL, checked_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, uid TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS sessions_uid ON sessions(uid);
CREATE TABLE IF NOT EXISTS webhook_events (id TEXT PRIMARY KEY, processed_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS checkout_locks (uid TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
