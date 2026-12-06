CREATE TABLE IF NOT EXISTS admin_marketing_consent (uid TEXT PRIMARY KEY, email TEXT NOT NULL, token TEXT NOT NULL UNIQUE, enabled INTEGER NOT NULL CHECK(enabled IN (0,1)), at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS admin_campaigns (id INTEGER PRIMARY KEY AUTOINCREMENT, subject TEXT NOT NULL, message TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('draft','queued','cancelled','complete')), at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS admin_campaign_delivery (campaign_id INTEGER NOT NULL, uid TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('pending','sending','sent','skipped','review')), updated INTEGER NOT NULL, PRIMARY KEY(campaign_id,uid));
CREATE INDEX IF NOT EXISTS admin_campaign_pending ON admin_campaign_delivery(state,campaign_id);
