-- One reminder per trial, sent about 24 hours before the free trial converts to a paid subscription.
-- sent_at: NULL = pending, 0 = not needed (trial cancelled or ended early), otherwise the send time (ms).
CREATE TABLE IF NOT EXISTS trial_reminders (subscription TEXT PRIMARY KEY, uid TEXT NOT NULL, trial_end INTEGER NOT NULL, sent_at INTEGER, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS trial_reminders_due ON trial_reminders(sent_at, trial_end);
CREATE INDEX IF NOT EXISTS trial_reminders_uid ON trial_reminders(uid);
CREATE INDEX IF NOT EXISTS contract_confirmations_unsent ON contract_confirmations(sent_at, created_at);
