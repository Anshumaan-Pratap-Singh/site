-- Additive only. No existing row, identity or history is removed or rewritten
-- except the one-off validation backfill below.

-- Route verification. A route is verified once it has completed two successful,
-- structurally valid scans. Routes that already completed a successful production
-- scan before this migration are backfilled from their recorded success time.
ALTER TABLE source_health ADD COLUMN validations INTEGER NOT NULL DEFAULT 0;
ALTER TABLE source_health ADD COLUMN verified_at INTEGER;
ALTER TABLE source_health ADD COLUMN quarantined_at INTEGER;
ALTER TABLE source_health ADD COLUMN quarantine_reason TEXT;
UPDATE source_health SET validations=2, verified_at=succeeded WHERE succeeded IS NOT NULL;

-- Field-level change history. occurred_at is the publisher's own event time when
-- known (for example a posting date); at remains the time OrbiTrading detected it.
ALTER TABLE opportunity_history ADD COLUMN detail TEXT CHECK(detail IS NULL OR json_valid(detail));
ALTER TABLE opportunity_history ADD COLUMN occurred_at INTEGER;

-- Routes discovered at runtime. They are scanned without a code deployment once
-- active, and stay labelled unverified until source_health.validations >= 2.
CREATE TABLE tracker_route (
  id TEXT PRIMARY KEY,
  firm TEXT NOT NULL,
  adapter TEXT NOT NULL,
  config TEXT NOT NULL CHECK(json_valid(config)),
  lifecycle TEXT NOT NULL CHECK(lifecycle IN ('candidate','active','quarantined','rejected','retired')),
  origin TEXT NOT NULL CHECK(origin IN ('discovery','rediscovery','administrator')),
  evidence_url TEXT NOT NULL,
  first_party INTEGER NOT NULL DEFAULT 0,
  replaces TEXT,
  reason TEXT,
  discovered_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX tracker_route_lifecycle ON tracker_route(lifecycle, firm);

-- Per-firm discovery schedule and last outcome (machine-readable audit trail).
CREATE TABLE tracker_firm_state (
  firm TEXT PRIMARY KEY,
  next_discovery INTEGER NOT NULL DEFAULT 0,
  last_discovery INTEGER,
  failures INTEGER NOT NULL DEFAULT 0,
  outcome TEXT,
  detail TEXT CHECK(detail IS NULL OR json_valid(detail))
) WITHOUT ROWID;
CREATE INDEX tracker_firm_due ON tracker_firm_state(next_discovery);

-- Employers found during discovery that are not yet registered. Always reviewed by
-- an administrator before they are added.
CREATE TABLE tracker_firm_candidate (
  candidate TEXT PRIMARY KEY,
  name TEXT,
  platform TEXT,
  evidence_url TEXT NOT NULL,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'review' CHECK(status IN ('review','accepted','rejected'))
) WITHOUT ROWID;

-- Operational events that may need an administrator, newest first.
CREATE TABLE tracker_event (
  seq INTEGER PRIMARY KEY,
  at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  subject TEXT NOT NULL,
  severity TEXT NOT NULL CHECK(severity IN ('info','attention','action')),
  detail TEXT CHECK(detail IS NULL OR json_valid(detail))
);
CREATE INDEX tracker_event_time ON tracker_event(at);
CREATE INDEX tracker_event_kind ON tracker_event(kind, subject, at);
