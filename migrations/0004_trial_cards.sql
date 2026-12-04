-- One free trial per payment card. card_hash is a SHA-256 of Stripe's card fingerprint (never the card number).
CREATE TABLE IF NOT EXISTS trial_cards (card_hash TEXT PRIMARY KEY, subscription TEXT NOT NULL, uid TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS trial_cards_subscription ON trial_cards(subscription);
