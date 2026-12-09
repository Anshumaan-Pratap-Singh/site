-- Saved Role Fit results (9 Dec 2026). The Worker also creates this table on first use.
-- Stores only the review output (scores, advice, short quoted lines), never the CV, letter or job ad.
-- The Worker keeps each person's newest 30; account deletion removes them.
CREATE TABLE IF NOT EXISTS role_fit_reviews (id TEXT PRIMARY KEY, uid TEXT NOT NULL, at INTEGER NOT NULL, meta TEXT NOT NULL, result TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS role_fit_reviews_uid_at ON role_fit_reviews (uid, at);
