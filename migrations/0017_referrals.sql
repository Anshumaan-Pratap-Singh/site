-- Refer a friend (9 Dec 2026). The Worker also creates these on first use (worker/referrals.mjs).
CREATE TABLE IF NOT EXISTS referral_codes (uid TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS referrals (friend_uid TEXT PRIMARY KEY, referrer_uid TEXT NOT NULL, status TEXT NOT NULL, claimed_at INTEGER NOT NULL, subscription TEXT, invoice TEXT, paid_at INTEGER, eligible_at INTEGER, credited_at INTEGER, coupon TEXT, reason TEXT);
CREATE INDEX IF NOT EXISTS referrals_referrer ON referrals (referrer_uid, status);
CREATE INDEX IF NOT EXISTS referrals_due ON referrals (status, eligible_at);
