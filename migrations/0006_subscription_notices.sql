-- Durable outbox for subscription notices (cancellation, end of contract, cooling-off, refunds, renewal
-- reminders). The webhook or action inserts and tries to send; the hourly cron retries. Rows are deleted
-- 30 days after sending and when the account is deleted.
CREATE TABLE IF NOT EXISTS email_outbox (key TEXT PRIMARY KEY, uid TEXT, to_email TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, sent_at INTEGER, attempts INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS email_outbox_pending ON email_outbox(sent_at, created_at);
CREATE INDEX IF NOT EXISTS email_outbox_uid ON email_outbox(uid);
-- Paid subscriptions, for the reminder sent at least every 6 months before a renewal payment.
-- last_notice_for: the payment time (ms) that the latest reminder was sent for.
CREATE TABLE IF NOT EXISTS renewal_reminders (subscription TEXT PRIMARY KEY, uid TEXT NOT NULL, started_at INTEGER NOT NULL, next_payment_at INTEGER, active INTEGER NOT NULL CHECK(active IN (0,1)), last_notice_for INTEGER, updated_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS renewal_reminders_due ON renewal_reminders(active, next_payment_at);
CREATE INDEX IF NOT EXISTS renewal_reminders_uid ON renewal_reminders(uid);
