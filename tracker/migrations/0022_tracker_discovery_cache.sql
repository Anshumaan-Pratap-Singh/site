-- Conditional discovery cache; never used without a fresh authorized HTTP request.
CREATE TABLE IF NOT EXISTS tracker_employer_page_cache(
 firm TEXT NOT NULL,url TEXT NOT NULL,etag TEXT,modified TEXT,links TEXT NOT NULL CHECK(json_valid(links)),
 checked_at INTEGER NOT NULL,revision INTEGER NOT NULL,PRIMARY KEY(firm,url)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS tracker_employer_page_cache_expiry ON tracker_employer_page_cache(checked_at);
