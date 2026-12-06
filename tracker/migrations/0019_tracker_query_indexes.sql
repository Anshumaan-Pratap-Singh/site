-- Additive covering/order indexes. No historical or source records are deleted.
CREATE INDEX IF NOT EXISTS opportunity_created_cursor ON opportunity(created_at DESC,id);
CREATE INDEX IF NOT EXISTS observation_kind_lookup ON observation(opportunity,(payload->>'kind'));
CREATE INDEX IF NOT EXISTS observation_missing_source ON observation(source) WHERE missing_since IS NOT NULL AND state<>'closed';
CREATE INDEX IF NOT EXISTS history_opportunity_cursor ON opportunity_history(opportunity,seq DESC);
CREATE INDEX IF NOT EXISTS tracker_report_cursor ON report(submitted DESC,id);
CREATE INDEX IF NOT EXISTS tracker_event_severity_cursor ON tracker_event(severity,seq DESC);
CREATE INDEX IF NOT EXISTS tracker_discovery_cursor ON tracker_discovery(candidate,source);
