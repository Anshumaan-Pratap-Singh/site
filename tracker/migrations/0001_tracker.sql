CREATE TABLE source_health (
  id TEXT PRIMARY KEY,
  firm TEXT NOT NULL,
  interval_minutes INTEGER NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  next_at INTEGER NOT NULL,
  lease_until INTEGER NOT NULL DEFAULT 0,
  lease TEXT,
  attempted INTEGER,
  succeeded INTEGER,
  snapshot_at INTEGER,
  failures INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  detected INTEGER,
  accepted INTEGER,
  new_count INTEGER,
  duration_ms INTEGER,
  requests INTEGER,
  rows_read INTEGER,
  rows_written INTEGER,
  etag TEXT,
  modified TEXT,
  anomaly_since INTEGER,
  anomaly_count INTEGER,
  review TEXT,
  cursor INTEGER
);
CREATE INDEX source_due ON source_health(enabled, next_at);
CREATE INDEX source_firm ON source_health(firm, lease_until);

CREATE TABLE opportunity (
  id TEXT PRIMARY KEY,
  firm TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX opportunity_firm ON opportunity(firm, id);

CREATE TABLE observation (
  source TEXT NOT NULL,
  external TEXT NOT NULL,
  opportunity TEXT NOT NULL REFERENCES opportunity(id),
  priority INTEGER NOT NULL,
  url TEXT NOT NULL,
  fingerprint TEXT,
  payload TEXT NOT NULL CHECK(json_valid(payload)),
  state TEXT NOT NULL CHECK(state IN ('open','soon','closed','unknown')),
  seen_at INTEGER NOT NULL,
  changed_at INTEGER,
  missing_since INTEGER,
  next_link INTEGER,
  link_status TEXT,
  link_checked INTEGER,
  PRIMARY KEY(source, external)
);
CREATE INDEX observation_opportunity ON observation(opportunity, state, priority DESC, seen_at DESC);
CREATE INDEX observation_url ON observation(url);
CREATE INDEX observation_fingerprint ON observation(fingerprint) WHERE fingerprint IS NOT NULL;
CREATE INDEX observation_link ON observation(next_link) WHERE next_link IS NOT NULL;

CREATE TABLE opportunity_history (
  seq INTEGER PRIMARY KEY,
  opportunity TEXT NOT NULL REFERENCES opportunity(id),
  source TEXT NOT NULL,
  external TEXT NOT NULL,
  at INTEGER NOT NULL,
  state TEXT NOT NULL,
  reason TEXT NOT NULL
);
CREATE INDEX history_opportunity ON opportunity_history(opportunity, at DESC);

CREATE TRIGGER observation_first AFTER INSERT ON observation
BEGIN
  INSERT INTO opportunity_history(opportunity,source,external,at,state,reason)
  VALUES(NEW.opportunity,NEW.source,NEW.external,NEW.seen_at,NEW.state,'first_observation');
END;

CREATE TRIGGER observation_transition AFTER UPDATE OF state ON observation
WHEN OLD.state <> NEW.state
BEGIN
  INSERT INTO opportunity_history(opportunity,source,external,at,state,reason)
  VALUES(NEW.opportunity,NEW.source,NEW.external,COALESCE(NEW.changed_at,NEW.seen_at),NEW.state,
    CASE
      WHEN NEW.missing_since IS NOT NULL THEN 'confirmed_absence'
      WHEN OLD.missing_since IS NOT NULL THEN 'reappeared'
      WHEN OLD.seen_at=NEW.seen_at AND NEW.state='closed' THEN 'published_deadline'
      ELSE 'source_evidence'
    END);
END;

CREATE TABLE scheduler (
  key TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
CREATE TABLE robots (
  origin TEXT PRIMARY KEY,
  rules TEXT NOT NULL,
  expires INTEGER NOT NULL,
  next_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE report_quota (
  reporter TEXT PRIMARY KEY,
  last_report TEXT NOT NULL,
  period INTEGER NOT NULL,
  count INTEGER NOT NULL
);
CREATE INDEX report_quota_period ON report_quota(period);
CREATE TABLE report (
  id TEXT PRIMARY KEY,
  submitted INTEGER NOT NULL,
  details TEXT NOT NULL
);
CREATE INDEX report_submitted ON report(submitted);
CREATE TABLE coverage (
  code TEXT NOT NULL,
  subject TEXT NOT NULL,
  detail TEXT NOT NULL,
  detected_at INTEGER NOT NULL,
  PRIMARY KEY(code, subject)
);
