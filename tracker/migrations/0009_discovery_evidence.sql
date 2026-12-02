-- Existing review entries are retained. Historical candidates may lack a source document.
ALTER TABLE tracker_discovery ADD COLUMN platform TEXT;
ALTER TABLE tracker_discovery ADD COLUMN evidence_url TEXT;
CREATE INDEX tracker_discovery_page ON tracker_discovery(candidate,source);
