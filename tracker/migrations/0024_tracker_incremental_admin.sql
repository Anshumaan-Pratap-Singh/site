-- Derived, additive admin summaries. Source observations and attempts remain authoritative.
CREATE TABLE IF NOT EXISTS tracker_admin_dirty (opportunity TEXT PRIMARY KEY) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS tracker_admin_fact (
 opportunity TEXT PRIMARY KEY, group_key TEXT NOT NULL, link_known INTEGER NOT NULL, broken INTEGER NOT NULL,
 initial_seed INTEGER NOT NULL, evidence_seed INTEGER NOT NULL, changed_at INTEGER, next_at INTEGER
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS tracker_admin_expiry ON tracker_admin_fact(next_at) WHERE next_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS tracker_admin_changed ON tracker_admin_fact(changed_at) WHERE changed_at IS NOT NULL;
CREATE TABLE IF NOT EXISTS tracker_admin_groups (
 group_key TEXT PRIMARY KEY, total INTEGER NOT NULL, known INTEGER NOT NULL, broken INTEGER NOT NULL,
 initial_seeds INTEGER NOT NULL, evidence_seeds INTEGER NOT NULL
) WITHOUT ROWID;
INSERT OR IGNORE INTO tracker_admin_dirty SELECT DISTINCT opportunity FROM observation;
CREATE TRIGGER IF NOT EXISTS tracker_admin_observation_insert AFTER INSERT ON observation BEGIN
 INSERT INTO tracker_admin_dirty VALUES(NEW.opportunity) ON CONFLICT(opportunity) DO NOTHING;
END;
CREATE TRIGGER IF NOT EXISTS tracker_admin_observation_delete AFTER DELETE ON observation BEGIN
 INSERT INTO tracker_admin_dirty VALUES(OLD.opportunity) ON CONFLICT(opportunity) DO NOTHING;
END;
CREATE TRIGGER IF NOT EXISTS tracker_admin_observation_update AFTER UPDATE OF opportunity,source,priority,seen_at,confirmed_at,missing_since,state,review_required,link_status,payload,initial_seed,evidence_seed,changed_at ON observation
WHEN OLD.opportunity IS NOT NEW.opportunity OR OLD.source IS NOT NEW.source OR OLD.priority IS NOT NEW.priority OR OLD.seen_at IS NOT NEW.seen_at OR OLD.confirmed_at IS NOT NEW.confirmed_at OR OLD.missing_since IS NOT NEW.missing_since OR OLD.state IS NOT NEW.state OR OLD.review_required IS NOT NEW.review_required OR OLD.link_status IS NOT NEW.link_status OR (OLD.payload->>'kind') IS NOT (NEW.payload->>'kind') OR (OLD.payload->>'opens') IS NOT (NEW.payload->>'opens') OR OLD.initial_seed IS NOT NEW.initial_seed OR OLD.evidence_seed IS NOT NEW.evidence_seed OR OLD.changed_at IS NOT NEW.changed_at BEGIN
 INSERT INTO tracker_admin_dirty VALUES(OLD.opportunity),(NEW.opportunity) ON CONFLICT(opportunity) DO NOTHING;
END;
CREATE TRIGGER IF NOT EXISTS tracker_admin_fact_insert AFTER INSERT ON tracker_admin_fact BEGIN
 INSERT INTO tracker_admin_groups VALUES(NEW.group_key,1,NEW.link_known,NEW.broken,NEW.initial_seed,NEW.evidence_seed)
 ON CONFLICT(group_key) DO UPDATE SET total=total+1,known=known+excluded.known,broken=broken+excluded.broken,initial_seeds=initial_seeds+excluded.initial_seeds,evidence_seeds=evidence_seeds+excluded.evidence_seeds;
END;
CREATE TRIGGER IF NOT EXISTS tracker_admin_fact_delete AFTER DELETE ON tracker_admin_fact BEGIN
 UPDATE tracker_admin_groups SET total=total-1,known=known-OLD.link_known,broken=broken-OLD.broken,initial_seeds=initial_seeds-OLD.initial_seed,evidence_seeds=evidence_seeds-OLD.evidence_seed WHERE group_key=OLD.group_key;
 DELETE FROM tracker_admin_groups WHERE group_key=OLD.group_key AND total=0;
END;
CREATE TRIGGER IF NOT EXISTS tracker_admin_fact_update AFTER UPDATE OF group_key,link_known,broken,initial_seed,evidence_seed ON tracker_admin_fact
WHEN OLD.group_key IS NOT NEW.group_key OR OLD.link_known IS NOT NEW.link_known OR OLD.broken IS NOT NEW.broken OR OLD.initial_seed IS NOT NEW.initial_seed OR OLD.evidence_seed IS NOT NEW.evidence_seed BEGIN
 UPDATE tracker_admin_groups SET total=total-1,known=known-OLD.link_known,broken=broken-OLD.broken,initial_seeds=initial_seeds-OLD.initial_seed,evidence_seeds=evidence_seeds-OLD.evidence_seed WHERE group_key=OLD.group_key;
 DELETE FROM tracker_admin_groups WHERE group_key=OLD.group_key AND total=0;
 INSERT INTO tracker_admin_groups VALUES(NEW.group_key,1,NEW.link_known,NEW.broken,NEW.initial_seed,NEW.evidence_seed)
 ON CONFLICT(group_key) DO UPDATE SET total=total+1,known=known+excluded.known,broken=broken+excluded.broken,initial_seeds=initial_seeds+excluded.initial_seeds,evidence_seeds=evidence_seeds+excluded.evidence_seeds;
END;
INSERT OR IGNORE INTO scheduler(key,value) SELECT 'admin-opportunity-count',COUNT(*) FROM opportunity;
CREATE TRIGGER IF NOT EXISTS tracker_admin_opportunity_insert AFTER INSERT ON opportunity BEGIN
 UPDATE scheduler SET value=value+1 WHERE key='admin-opportunity-count';
END;
CREATE TRIGGER IF NOT EXISTS tracker_admin_opportunity_delete AFTER DELETE ON opportunity BEGIN
 UPDATE scheduler SET value=value-1 WHERE key='admin-opportunity-count';
END;
CREATE TABLE IF NOT EXISTS tracker_attempt_rollup (
 day INTEGER NOT NULL,duration_ms INTEGER NOT NULL,attempts INTEGER NOT NULL,requests INTEGER NOT NULL,
 snapshot_reads NUMERIC NOT NULL,read_count INTEGER NOT NULL,snapshot_writes NUMERIC NOT NULL,write_count INTEGER NOT NULL,
 PRIMARY KEY(day,duration_ms)
) WITHOUT ROWID;
INSERT INTO tracker_attempt_rollup SELECT attempted/86400000,duration_ms,COUNT(*),SUM(requests),COALESCE(SUM(json_extract(detail,'$.snapshotReads')),0),COUNT(json_extract(detail,'$.snapshotReads')),COALESCE(SUM(json_extract(detail,'$.snapshotWrites')),0),COUNT(json_extract(detail,'$.snapshotWrites')) FROM tracker_attempt GROUP BY attempted/86400000,duration_ms;
CREATE TRIGGER IF NOT EXISTS tracker_attempt_rollup_insert AFTER INSERT ON tracker_attempt BEGIN
 INSERT INTO tracker_attempt_rollup VALUES(NEW.attempted/86400000,NEW.duration_ms,1,NEW.requests,COALESCE(json_extract(NEW.detail,'$.snapshotReads'),0),json_extract(NEW.detail,'$.snapshotReads') IS NOT NULL,COALESCE(json_extract(NEW.detail,'$.snapshotWrites'),0),json_extract(NEW.detail,'$.snapshotWrites') IS NOT NULL)
 ON CONFLICT(day,duration_ms) DO UPDATE SET attempts=attempts+1,requests=requests+excluded.requests,snapshot_reads=snapshot_reads+excluded.snapshot_reads,read_count=read_count+excluded.read_count,snapshot_writes=snapshot_writes+excluded.snapshot_writes,write_count=write_count+excluded.write_count;
END;
CREATE TRIGGER IF NOT EXISTS tracker_attempt_rollup_delete AFTER DELETE ON tracker_attempt BEGIN
 UPDATE tracker_attempt_rollup SET attempts=attempts-1,requests=requests-OLD.requests,snapshot_reads=snapshot_reads-COALESCE(json_extract(OLD.detail,'$.snapshotReads'),0),read_count=read_count-(json_extract(OLD.detail,'$.snapshotReads') IS NOT NULL),snapshot_writes=snapshot_writes-COALESCE(json_extract(OLD.detail,'$.snapshotWrites'),0),write_count=write_count-(json_extract(OLD.detail,'$.snapshotWrites') IS NOT NULL) WHERE day=OLD.attempted/86400000 AND duration_ms=OLD.duration_ms;
 DELETE FROM tracker_attempt_rollup WHERE day=OLD.attempted/86400000 AND duration_ms=OLD.duration_ms AND attempts=0;
END;
CREATE TRIGGER IF NOT EXISTS tracker_attempt_rollup_update AFTER UPDATE OF attempted,duration_ms,requests,detail ON tracker_attempt
WHEN OLD.attempted IS NOT NEW.attempted OR OLD.duration_ms IS NOT NEW.duration_ms OR OLD.requests IS NOT NEW.requests OR OLD.detail IS NOT NEW.detail BEGIN
 UPDATE tracker_attempt_rollup SET attempts=attempts-1,requests=requests-OLD.requests,snapshot_reads=snapshot_reads-COALESCE(json_extract(OLD.detail,'$.snapshotReads'),0),read_count=read_count-(json_extract(OLD.detail,'$.snapshotReads') IS NOT NULL),snapshot_writes=snapshot_writes-COALESCE(json_extract(OLD.detail,'$.snapshotWrites'),0),write_count=write_count-(json_extract(OLD.detail,'$.snapshotWrites') IS NOT NULL) WHERE day=OLD.attempted/86400000 AND duration_ms=OLD.duration_ms;
 DELETE FROM tracker_attempt_rollup WHERE day=OLD.attempted/86400000 AND duration_ms=OLD.duration_ms AND attempts=0;
 INSERT INTO tracker_attempt_rollup VALUES(NEW.attempted/86400000,NEW.duration_ms,1,NEW.requests,COALESCE(json_extract(NEW.detail,'$.snapshotReads'),0),json_extract(NEW.detail,'$.snapshotReads') IS NOT NULL,COALESCE(json_extract(NEW.detail,'$.snapshotWrites'),0),json_extract(NEW.detail,'$.snapshotWrites') IS NOT NULL)
 ON CONFLICT(day,duration_ms) DO UPDATE SET attempts=attempts+1,requests=requests+excluded.requests,snapshot_reads=snapshot_reads+excluded.snapshot_reads,read_count=read_count+excluded.read_count,snapshot_writes=snapshot_writes+excluded.snapshot_writes,write_count=write_count+excluded.write_count;
END;
CREATE INDEX IF NOT EXISTS tracker_field_changes_at ON opportunity_history(at) WHERE reason='field_change';
CREATE INDEX IF NOT EXISTS tracker_events_severity_at ON tracker_event(severity,at);
INSERT OR IGNORE INTO scheduler(key,value) VALUES('archive-search-revision',CAST(strftime('%s','now') AS INTEGER)*1000);
CREATE TRIGGER IF NOT EXISTS tracker_search_insert AFTER INSERT ON observation BEGIN UPDATE scheduler SET value=MAX(value+1,CAST(strftime('%s','now') AS INTEGER)*1000) WHERE key='archive-search-revision'; END;
CREATE TRIGGER IF NOT EXISTS tracker_search_delete AFTER DELETE ON observation BEGIN UPDATE scheduler SET value=MAX(value+1,CAST(strftime('%s','now') AS INTEGER)*1000) WHERE key='archive-search-revision'; END;
CREATE TRIGGER IF NOT EXISTS tracker_search_update AFTER UPDATE OF opportunity,payload ON observation WHEN OLD.opportunity IS NOT NEW.opportunity OR OLD.payload IS NOT NEW.payload BEGIN UPDATE scheduler SET value=MAX(value+1,CAST(strftime('%s','now') AS INTEGER)*1000) WHERE key='archive-search-revision'; END;
