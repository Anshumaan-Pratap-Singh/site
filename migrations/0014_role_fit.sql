-- Role Fit usage counters (9 Dec 2026). The Worker also creates this table on first use.
-- k is a Firebase uid (reviews used that day) or '*neurons' (Workers AI neurons spent that day).
CREATE TABLE IF NOT EXISTS role_fit_usage (k TEXT NOT NULL, day TEXT NOT NULL, n REAL NOT NULL DEFAULT 0, PRIMARY KEY (k, day));
