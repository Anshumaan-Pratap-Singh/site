-- Preserve existing reports and allow an administrator to resolve or reopen them.
CREATE TABLE IF NOT EXISTS report_review (
 id TEXT PRIMARY KEY REFERENCES report(id) ON DELETE CASCADE,
 state TEXT NOT NULL CHECK(state IN ('open','resolved')),
 reviewed INTEGER NOT NULL,
 actor TEXT NOT NULL
);
