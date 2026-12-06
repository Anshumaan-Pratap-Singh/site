-- Existing marketing drafts retain their original consent scope and are never sent as essential notices.
ALTER TABLE admin_campaigns ADD COLUMN service_kind TEXT;
ALTER TABLE admin_campaigns ADD COLUMN attachments TEXT;
