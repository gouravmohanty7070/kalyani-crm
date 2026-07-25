-- New notification types used by later migrations.
-- Kept in a standalone migration because a newly added enum value cannot be
-- referenced in the same transaction that adds it.

ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'task_verified';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'document_uploaded';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'log_verified';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'log_approved';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'task_in_progress';

ALTER TYPE notification_category ADD VALUE IF NOT EXISTS 'documents';
