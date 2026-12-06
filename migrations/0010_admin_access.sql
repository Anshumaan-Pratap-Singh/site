CREATE TABLE IF NOT EXISTS admin_access_policy (uid TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('complimentary','suspended')), expires_at INTEGER NOT NULL, reason TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS admin_delegates (uid TEXT PRIMARY KEY, at INTEGER NOT NULL);
