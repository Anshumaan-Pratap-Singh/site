-- Additive indexes, no changes to stored records.
CREATE INDEX IF NOT EXISTS tracker_origin_owner ON tracker_origin(owner) WHERE owner<>'';
CREATE INDEX IF NOT EXISTS observation_review_opportunity ON observation(opportunity,review_required);
CREATE INDEX IF NOT EXISTS source_verified_firm ON source_health(firm) WHERE validations>=2 AND quarantined_at IS NULL AND registry_state='enabled' AND enabled=1;
CREATE INDEX IF NOT EXISTS tracker_manual_expires ON tracker_manual(expires);
