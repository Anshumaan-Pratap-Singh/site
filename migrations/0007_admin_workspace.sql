-- Additive administration tables; no existing billing or user rows are modified.
CREATE TABLE IF NOT EXISTS admin_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admin_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, outcome TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admin_revisions (id INTEGER PRIMARY KEY AUTOINCREMENT, bank TEXT NOT NULL, question_id TEXT NOT NULL, patch TEXT NOT NULL, original TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('draft','published','retired')), at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS admin_revisions_bank ON admin_revisions(bank,question_id,state,id DESC);
CREATE TABLE IF NOT EXISTS admin_expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL, currency TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0), void INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS admin_support (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, email TEXT NOT NULL, subject TEXT NOT NULL, message TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'open', at INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS admin_support_uid ON admin_support(uid,at);
