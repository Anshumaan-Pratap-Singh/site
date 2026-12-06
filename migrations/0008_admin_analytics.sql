-- Optional first-party analytics; bounded daily buckets and health observations.
CREATE TABLE IF NOT EXISTS admin_analytics_consent (uid TEXT PRIMARY KEY, enabled INTEGER NOT NULL CHECK(enabled IN (0,1)), updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS admin_activity (uid TEXT NOT NULL, day INTEGER NOT NULL, feature TEXT NOT NULL, device TEXT NOT NULL, last_bucket INTEGER NOT NULL, samples INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(uid,day,feature,device));
CREATE INDEX IF NOT EXISTS admin_activity_day ON admin_activity(day,feature);
CREATE TABLE IF NOT EXISTS admin_health_history (hour INTEGER PRIMARY KEY, observed_at INTEGER NOT NULL, billing_ok INTEGER NOT NULL, tracker_ok INTEGER NOT NULL, active_subscribers INTEGER, tracker_ms INTEGER);
CREATE TABLE IF NOT EXISTS admin_error_counts (day INTEGER NOT NULL, feature TEXT NOT NULL, category TEXT NOT NULL, total INTEGER NOT NULL, PRIMARY KEY(day,feature,category));
CREATE TABLE IF NOT EXISTS admin_error_buckets (uid TEXT NOT NULL, day INTEGER NOT NULL, feature TEXT NOT NULL, category TEXT NOT NULL, bucket INTEGER NOT NULL, PRIMARY KEY(uid,day,feature,category,bucket));
