-- Materialise invariant listing fields; source health, ranking, time-dependent states
-- and authorization remain live. Ordinary tables/triggers preserve D1/Turso exports.
CREATE TABLE IF NOT EXISTS tracker_listing_projection (
 source TEXT NOT NULL, external TEXT NOT NULL, opportunity TEXT NOT NULL,
 sibling TEXT NOT NULL CHECK(json_valid(sibling)), aliases TEXT NOT NULL CHECK(json_valid(aliases)),
 PRIMARY KEY(source,external), FOREIGN KEY(source,external) REFERENCES observation(source,external) ON DELETE CASCADE ON UPDATE CASCADE
) WITHOUT ROWID;
INSERT INTO tracker_listing_projection(source,external,opportunity,sibling,aliases)
SELECT ob.source,ob.external,ob.opportunity,
  (SELECT json_object('opens',MIN(sib.payload->>'opens'),'closes',MAX(sib.payload->>'closes'),'deadlineAt',MAX(sib.payload->>'deadlineAt'),
        'postedOn',MIN(sib.payload->>'postedOn'),'rolling',MAX(sib.payload->>'deadlineKind'='rolling'))
        FROM observation sib WHERE sib.opportunity=ob.opportunity AND sib.rowid<>ob.rowid AND sib.review_required=0),
  (SELECT json_group_array(alias) FROM (
        SELECT DISTINCT token.value AS alias FROM observation alias_source,
          json_each(alias_source.payload,'$.legacyKeys') token
        WHERE alias_source.opportunity=ob.opportunity AND token.type='text' LIMIT 30))
FROM observation ob WHERE 1 ON CONFLICT(source,external) DO UPDATE SET opportunity=excluded.opportunity,sibling=excluded.sibling,aliases=excluded.aliases
WHERE tracker_listing_projection.opportunity IS NOT excluded.opportunity OR tracker_listing_projection.sibling IS NOT excluded.sibling OR tracker_listing_projection.aliases IS NOT excluded.aliases;
CREATE TRIGGER IF NOT EXISTS tracker_listing_projection_insert AFTER INSERT ON observation BEGIN
 INSERT INTO tracker_listing_projection(source,external,opportunity,sibling,aliases)
 SELECT ob.source,ob.external,ob.opportunity,
  (SELECT json_object('opens',MIN(sib.payload->>'opens'),'closes',MAX(sib.payload->>'closes'),'deadlineAt',MAX(sib.payload->>'deadlineAt'),
        'postedOn',MIN(sib.payload->>'postedOn'),'rolling',MAX(sib.payload->>'deadlineKind'='rolling'))
        FROM observation sib WHERE sib.opportunity=ob.opportunity AND sib.rowid<>ob.rowid AND sib.review_required=0),
  (SELECT json_group_array(alias) FROM (
        SELECT DISTINCT token.value AS alias FROM observation alias_source,
          json_each(alias_source.payload,'$.legacyKeys') token
        WHERE alias_source.opportunity=ob.opportunity AND token.type='text' LIMIT 30))
FROM observation ob WHERE ob.opportunity=NEW.opportunity ON CONFLICT(source,external) DO UPDATE SET opportunity=excluded.opportunity,sibling=excluded.sibling,aliases=excluded.aliases
WHERE tracker_listing_projection.opportunity IS NOT excluded.opportunity OR tracker_listing_projection.sibling IS NOT excluded.sibling OR tracker_listing_projection.aliases IS NOT excluded.aliases;
END;
CREATE TRIGGER IF NOT EXISTS tracker_listing_projection_delete AFTER DELETE ON observation BEGIN
 DELETE FROM tracker_listing_projection WHERE source=OLD.source AND external=OLD.external;
 INSERT INTO tracker_listing_projection(source,external,opportunity,sibling,aliases)
 SELECT ob.source,ob.external,ob.opportunity,
  (SELECT json_object('opens',MIN(sib.payload->>'opens'),'closes',MAX(sib.payload->>'closes'),'deadlineAt',MAX(sib.payload->>'deadlineAt'),
        'postedOn',MIN(sib.payload->>'postedOn'),'rolling',MAX(sib.payload->>'deadlineKind'='rolling'))
        FROM observation sib WHERE sib.opportunity=ob.opportunity AND sib.rowid<>ob.rowid AND sib.review_required=0),
  (SELECT json_group_array(alias) FROM (
        SELECT DISTINCT token.value AS alias FROM observation alias_source,
          json_each(alias_source.payload,'$.legacyKeys') token
        WHERE alias_source.opportunity=ob.opportunity AND token.type='text' LIMIT 30))
FROM observation ob WHERE ob.opportunity=OLD.opportunity ON CONFLICT(source,external) DO UPDATE SET opportunity=excluded.opportunity,sibling=excluded.sibling,aliases=excluded.aliases
WHERE tracker_listing_projection.opportunity IS NOT excluded.opportunity OR tracker_listing_projection.sibling IS NOT excluded.sibling OR tracker_listing_projection.aliases IS NOT excluded.aliases;
END;
CREATE TRIGGER IF NOT EXISTS tracker_listing_projection_update AFTER UPDATE OF source,external,opportunity,payload,review_required ON observation
WHEN OLD.source IS NOT NEW.source OR OLD.external IS NOT NEW.external OR OLD.opportunity IS NOT NEW.opportunity OR OLD.payload IS NOT NEW.payload OR OLD.review_required IS NOT NEW.review_required
BEGIN
 DELETE FROM tracker_listing_projection WHERE source=OLD.source AND external=OLD.external AND (OLD.source IS NOT NEW.source OR OLD.external IS NOT NEW.external);
 INSERT INTO tracker_listing_projection(source,external,opportunity,sibling,aliases)
 SELECT ob.source,ob.external,ob.opportunity,
  (SELECT json_object('opens',MIN(sib.payload->>'opens'),'closes',MAX(sib.payload->>'closes'),'deadlineAt',MAX(sib.payload->>'deadlineAt'),
        'postedOn',MIN(sib.payload->>'postedOn'),'rolling',MAX(sib.payload->>'deadlineKind'='rolling'))
        FROM observation sib WHERE sib.opportunity=ob.opportunity AND sib.rowid<>ob.rowid AND sib.review_required=0),
  (SELECT json_group_array(alias) FROM (
        SELECT DISTINCT token.value AS alias FROM observation alias_source,
          json_each(alias_source.payload,'$.legacyKeys') token
        WHERE alias_source.opportunity=ob.opportunity AND token.type='text' LIMIT 30))
FROM observation ob WHERE ob.opportunity IN (OLD.opportunity,NEW.opportunity) ON CONFLICT(source,external) DO UPDATE SET opportunity=excluded.opportunity,sibling=excluded.sibling,aliases=excluded.aliases
WHERE tracker_listing_projection.opportunity IS NOT excluded.opportunity OR tracker_listing_projection.sibling IS NOT excluded.sibling OR tracker_listing_projection.aliases IS NOT excluded.aliases;
END;
