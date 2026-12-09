-- Annual plans: an additional, earlier reminder about 30 days before each yearly renewal (DMCCA s.259(6)).
-- period_ms: length of the current billing period (ms), recorded from Stripe; >= 360 days marks an annual plan.
-- early_notice_for: the payment time (ms) that the earlier annual reminder was sent for.
ALTER TABLE renewal_reminders ADD COLUMN period_ms INTEGER;
ALTER TABLE renewal_reminders ADD COLUMN early_notice_for INTEGER;
