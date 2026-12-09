-- Role Fit: hash of the inputs so identical submissions return the saved review (9 Dec 2026).
-- The Worker also adds this column on first use.
ALTER TABLE role_fit_reviews ADD COLUMN h TEXT;
CREATE INDEX IF NOT EXISTS role_fit_reviews_uid_h ON role_fit_reviews (uid, h);
