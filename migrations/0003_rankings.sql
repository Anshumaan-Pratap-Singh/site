CREATE TABLE IF NOT EXISTS ranked_attempts (
 uid TEXT NOT NULL, day INTEGER NOT NULL, alias TEXT NOT NULL, started_at INTEGER NOT NULL,
 questions TEXT NOT NULL, score INTEGER, correct INTEGER, wrong INTEGER, elapsed_ms INTEGER, submitted_at INTEGER, deleted INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(uid,day)
);
CREATE INDEX IF NOT EXISTS ranked_day_score ON ranked_attempts(day,score DESC,elapsed_ms ASC);
