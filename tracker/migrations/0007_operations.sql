-- Add operational metadata without changing the deployed observation states or historical identities.
ALTER TABLE source_health ADD COLUMN diagnostics TEXT CHECK(diagnostics IS NULL OR json_valid(diagnostics));
ALTER TABLE source_health ADD COLUMN pending_until INTEGER NOT NULL DEFAULT 0;
ALTER TABLE source_health ADD COLUMN metadata TEXT CHECK(metadata IS NULL OR json_valid(metadata));
ALTER TABLE observation ADD COLUMN confirmed_at INTEGER;
ALTER TABLE observation ADD COLUMN initial_seed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE observation ADD COLUMN evidence_seed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE observation ADD COLUMN pending_until INTEGER NOT NULL DEFAULT 0;
ALTER TABLE observation ADD COLUMN absence_checked INTEGER;
ALTER TABLE observation ADD COLUMN review_required INTEGER NOT NULL DEFAULT 0;

CREATE TABLE tracker_usage (
  day INTEGER NOT NULL,
  kind TEXT NOT NULL,
  used INTEGER NOT NULL CHECK(used>=0),
  PRIMARY KEY(day,kind)
) WITHOUT ROWID;

CREATE TABLE tracker_origin (
  origin TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  expires INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE tracker_attempt (
  source TEXT NOT NULL,
  attempted INTEGER NOT NULL,
  outcome TEXT NOT NULL,
  duration_ms INTEGER NOT NULL,
  requests INTEGER NOT NULL,
  detail TEXT NOT NULL CHECK(json_valid(detail)),
  PRIMARY KEY(source,attempted)
) WITHOUT ROWID;
CREATE INDEX tracker_attempt_time ON tracker_attempt(attempted);

CREATE TABLE tracker_manual (
  id TEXT PRIMARY KEY,
  selector TEXT NOT NULL CHECK(selector IN ('all','adapter','firm','source','failed')),
  value TEXT NOT NULL,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  max_sources INTEGER NOT NULL CHECK(max_sources BETWEEN 1 AND 100)
) WITHOUT ROWID;
CREATE TABLE tracker_manual_dispatch (
  request TEXT NOT NULL REFERENCES tracker_manual(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  dispatched INTEGER NOT NULL,
  PRIMARY KEY(request,source)
) WITHOUT ROWID;

CREATE TABLE tracker_discovery (
  source TEXT NOT NULL,
  candidate TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('review')),
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  PRIMARY KEY(source,candidate)
) WITHOUT ROWID;

-- The 18 original records were independently checked when seeded.
UPDATE observation SET confirmed_at=seen_at,initial_seed=1 WHERE opportunity IN (
  'deshaw-london-insight-2027','greenhouse:imc:4907430101','greenhouse:imc:4962456101',
  'greenhouse:imc:4842595101','greenhouse:grahamcapitalmanagement:4721074005',
  'greenhouse:dvtrading:4702083005','greenhouse:dvtrading:4733133005',
  'greenhouse:dvtrading:4719135005','greenhouse:dvtrading:4733138005',
  'greenhouse:axq:6181069004','greenhouse:veritiongroupllcinternships:5260165007',
  'greenhouse:veritiongroupllcinternships:5260623007','greenhouse:point72:7297642002',
  'greenhouse:capstoneinvestmentadvisors:8859054002','greenhouse:pdtpartners:8263031',
  'greenhouse:gelbergroup:4716779006','evidence:optiver-apac:trading-2027-singapore',
  'evidence:janestreet-campus:see-london-2027'
);
