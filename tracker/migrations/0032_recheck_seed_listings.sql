-- Listings that no scanned careers board covers (researched seeds, legacy and Trackr imports)
-- were never checked again after import. Queue each open one for a re-check of its own link
-- (tracker/postings.mjs), spread over the next two days so the first pass is gradual.
UPDATE observation SET next_link=CAST(unixepoch('now') AS INTEGER)*1000 + (abs(random()) % 172800000), pending_until=0
WHERE state<>'closed' AND source GLOB 'evidence:*' AND url GLOB 'https://?*/*'
  AND NOT EXISTS (SELECT 1 FROM source_health h WHERE h.id=observation.source);
