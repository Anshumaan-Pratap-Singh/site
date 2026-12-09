-- Optional leaderboard university badge (9 Dec 2026). The Worker also creates this table on first use.
-- university is an id from worker/universities.mjs; the row is deleted when the user clears it or deletes their account.
CREATE TABLE IF NOT EXISTS user_profiles (uid TEXT PRIMARY KEY, university TEXT, updated_at INTEGER NOT NULL);
