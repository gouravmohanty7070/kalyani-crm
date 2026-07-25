-- Root cause of revision #7 ("photo upload not working for checklists").
--
-- Migration 00009 declared storage policies for the task-photos and
-- daily-log-photos buckets, but they are absent from the deployed database
-- (pg_policies on storage.objects only contained the project-documents rules).
-- With RLS enabled and no INSERT policy, every upload was rejected with
-- "new row violates row-level security policy" — which matches task_photos
-- having never received a single row.
--
-- These are also tighter than the originals: 00009 would have allowed any
-- authenticated user to write anywhere in the bucket, whereas uploads are now
-- confined to the user's own folder, consistent with the delete rule and with
-- the `${userId}/${entityId}/${file}` paths the app writes.

-- -------------------------------------------------------
-- task-photos
-- -------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can upload task photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload task photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'task-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Anyone can view task photos" ON storage.objects;
CREATE POLICY "Anyone can view task photos"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'task-photos');

DROP POLICY IF EXISTS "Users can delete own task photos" ON storage.objects;
CREATE POLICY "Users can delete own task photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'task-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- -------------------------------------------------------
-- daily-log-photos
-- -------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can upload daily log photos" ON storage.objects;
CREATE POLICY "Authenticated users can upload daily log photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'daily-log-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Anyone can view daily log photos" ON storage.objects;
CREATE POLICY "Anyone can view daily log photos"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'daily-log-photos');

DROP POLICY IF EXISTS "Users can delete own daily log photos" ON storage.objects;
CREATE POLICY "Users can delete own daily log photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'daily-log-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Make sure both buckets exist with the expected limits (idempotent).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('task-photos', 'task-photos', true, 10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('daily-log-photos', 'daily-log-photos', true, 10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
ON CONFLICT (id) DO UPDATE
  SET file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types,
      public = EXCLUDED.public;
