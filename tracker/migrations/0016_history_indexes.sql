-- The listings feed looks up each programme's history three times per row. Without these
-- indexes SQLite rebuilt a temporary index over the whole history table on every page.
CREATE INDEX IF NOT EXISTS opportunity_history_state ON opportunity_history(opportunity, state, at);
CREATE INDEX IF NOT EXISTS opportunity_history_reason ON opportunity_history(opportunity, reason, at);
