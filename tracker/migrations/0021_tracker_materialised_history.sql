-- Derived metadata only; observations and history remain authoritative.
CREATE TABLE IF NOT EXISTS tracker_history_summary (
  opportunity TEXT PRIMARY KEY REFERENCES opportunity(id) ON DELETE CASCADE,
  opened_at INTEGER,last_open_at INTEGER,first_closed_at INTEGER,fields_changed_at INTEGER
) WITHOUT ROWID;
INSERT OR REPLACE INTO tracker_history_summary
  SELECT opportunity,MAX(CASE WHEN state='open' AND reason<>'first_observation' THEN at END),
  MAX(CASE WHEN state='open' THEN at END),MIN(CASE WHEN state='closed' THEN at END),
  MAX(CASE WHEN reason='field_change' THEN at END) FROM opportunity_history GROUP BY opportunity;
CREATE TRIGGER IF NOT EXISTS tracker_history_summary_insert AFTER INSERT ON opportunity_history BEGIN
  INSERT INTO tracker_history_summary VALUES(NEW.opportunity,
    CASE WHEN NEW.state='open' AND NEW.reason<>'first_observation' THEN NEW.at END,
    CASE WHEN NEW.state='open' THEN NEW.at END,
    CASE WHEN NEW.state='closed' THEN NEW.at END,
    CASE WHEN NEW.reason='field_change' THEN NEW.at END)
  ON CONFLICT(opportunity) DO UPDATE SET
    opened_at=COALESCE(MAX(opened_at,excluded.opened_at),opened_at,excluded.opened_at),
    last_open_at=COALESCE(MAX(last_open_at,excluded.last_open_at),last_open_at,excluded.last_open_at),
    first_closed_at=COALESCE(MIN(first_closed_at,excluded.first_closed_at),first_closed_at,excluded.first_closed_at),
    fields_changed_at=COALESCE(MAX(fields_changed_at,excluded.fields_changed_at),fields_changed_at,excluded.fields_changed_at)
  WHERE (excluded.opened_at IS NOT NULL AND (opened_at IS NULL OR excluded.opened_at>opened_at))
    OR (excluded.last_open_at IS NOT NULL AND (last_open_at IS NULL OR excluded.last_open_at>last_open_at))
    OR (excluded.first_closed_at IS NOT NULL AND (first_closed_at IS NULL OR excluded.first_closed_at<first_closed_at))
    OR (excluded.fields_changed_at IS NOT NULL AND (fields_changed_at IS NULL OR excluded.fields_changed_at>fields_changed_at));
END;
CREATE TRIGGER IF NOT EXISTS tracker_history_summary_delete AFTER DELETE ON opportunity_history BEGIN
  DELETE FROM tracker_history_summary WHERE opportunity=OLD.opportunity;
  INSERT INTO tracker_history_summary(opportunity,opened_at,last_open_at,first_closed_at,fields_changed_at)
  SELECT opportunity,MAX(CASE WHEN state='open' AND reason<>'first_observation' THEN at END),
  MAX(CASE WHEN state='open' THEN at END),MIN(CASE WHEN state='closed' THEN at END),
  MAX(CASE WHEN reason='field_change' THEN at END)
  FROM opportunity_history WHERE opportunity=OLD.opportunity GROUP BY opportunity;
END;
CREATE TRIGGER IF NOT EXISTS tracker_history_summary_update AFTER UPDATE OF opportunity,at,state,reason ON opportunity_history BEGIN
  DELETE FROM tracker_history_summary WHERE opportunity=OLD.opportunity;
  INSERT INTO tracker_history_summary(opportunity,opened_at,last_open_at,first_closed_at,fields_changed_at)
  SELECT opportunity,MAX(CASE WHEN state='open' AND reason<>'first_observation' THEN at END),
  MAX(CASE WHEN state='open' THEN at END),MIN(CASE WHEN state='closed' THEN at END),
  MAX(CASE WHEN reason='field_change' THEN at END)
  FROM opportunity_history WHERE opportunity=OLD.opportunity GROUP BY opportunity;
  DELETE FROM tracker_history_summary WHERE opportunity=NEW.opportunity;
  INSERT INTO tracker_history_summary(opportunity,opened_at,last_open_at,first_closed_at,fields_changed_at)
  SELECT opportunity,MAX(CASE WHEN state='open' AND reason<>'first_observation' THEN at END),
  MAX(CASE WHEN state='open' THEN at END),MIN(CASE WHEN state='closed' THEN at END),
  MAX(CASE WHEN reason='field_change' THEN at END)
  FROM opportunity_history WHERE opportunity=NEW.opportunity GROUP BY opportunity;
END;
INSERT OR IGNORE INTO scheduler(key,value) VALUES('runtime-route-revision',1);
CREATE TRIGGER IF NOT EXISTS tracker_route_revision_insert AFTER INSERT ON tracker_route BEGIN
  INSERT INTO scheduler(key,value) VALUES('runtime-route-revision',1)
  ON CONFLICT(key) DO UPDATE SET value=value+1;
END;
CREATE TRIGGER IF NOT EXISTS tracker_route_revision_delete AFTER DELETE ON tracker_route BEGIN
  INSERT INTO scheduler(key,value) VALUES('runtime-route-revision',1)
  ON CONFLICT(key) DO UPDATE SET value=value+1;
END;
CREATE TRIGGER IF NOT EXISTS tracker_route_revision_update AFTER UPDATE OF id,firm,adapter,config,lifecycle ON tracker_route
WHEN OLD.id IS NOT NEW.id OR OLD.firm IS NOT NEW.firm OR OLD.adapter IS NOT NEW.adapter OR OLD.config IS NOT NEW.config OR OLD.lifecycle IS NOT NEW.lifecycle BEGIN
  INSERT INTO scheduler(key,value) VALUES('runtime-route-revision',1)
  ON CONFLICT(key) DO UPDATE SET value=value+1;
END;
