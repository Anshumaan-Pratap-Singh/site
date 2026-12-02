-- Existing enabled=0 rows retain their administrator stop. Registry policy is independent.
ALTER TABLE source_health ADD COLUMN registry_state TEXT NOT NULL DEFAULT 'enabled'
  CHECK (registry_state IN ('enabled','disabled','permission','technical','removed'));
ALTER TABLE source_health ADD COLUMN paused_until INTEGER NOT NULL DEFAULT 0;
ALTER TABLE source_health ADD COLUMN last_change INTEGER;
ALTER TABLE source_health ADD COLUMN revision TEXT;
CREATE INDEX source_schedule ON source_health(registry_state,enabled,next_at);
CREATE INDEX opportunity_recent ON opportunity(created_at DESC,id);
CREATE INDEX observation_active_delivery ON observation(state,source,opportunity) WHERE state IN ('open','soon') AND missing_since IS NULL;
