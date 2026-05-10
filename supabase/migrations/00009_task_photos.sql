-- Task photos table
CREATE TABLE IF NOT EXISTS public.task_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.checklist_tasks(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  caption TEXT,
  uploaded_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_task_photos_task_id ON public.task_photos(task_id);
CREATE INDEX IF NOT EXISTS idx_task_photos_uploaded_by ON public.task_photos(uploaded_by);

-- RLS
ALTER TABLE public.task_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view task photos"
  ON public.task_photos FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert task photos"
  ON public.task_photos FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = uploaded_by);

CREATE POLICY "Users can delete own task photos"
  ON public.task_photos FOR DELETE
  TO authenticated
  USING (auth.uid() = uploaded_by);

-- Storage buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('task-photos', 'task-photos', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic']),
  ('daily-log-photos', 'daily-log-photos', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
ON CONFLICT (id) DO NOTHING;

-- Storage policies for task-photos
CREATE POLICY "Authenticated users can upload task photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'task-photos');

CREATE POLICY "Anyone can view task photos"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'task-photos');

CREATE POLICY "Users can delete own task photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'task-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Storage policies for daily-log-photos
CREATE POLICY "Authenticated users can upload daily log photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'daily-log-photos');

CREATE POLICY "Anyone can view daily log photos"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'daily-log-photos');

CREATE POLICY "Users can delete own daily log photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'daily-log-photos' AND auth.uid()::text = (storage.foldername(name))[1]);
