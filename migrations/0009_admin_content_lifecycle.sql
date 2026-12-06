CREATE TABLE IF NOT EXISTS admin_questions (id TEXT PRIMARY KEY, content TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('draft','published')), at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS admin_question_archive (bank TEXT NOT NULL, question_id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(bank,question_id));
CREATE TABLE IF NOT EXISTS admin_publish_queue (revision_id INTEGER PRIMARY KEY, due INTEGER NOT NULL, actor TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('scheduled','published','cancelled','failed')), at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS admin_publish_due ON admin_publish_queue(state,due);
