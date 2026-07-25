-- Revision #4: per-project document library (drawings, approvals, contracts...).

CREATE TABLE IF NOT EXISTS project_documents (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  description  TEXT,
  storage_path TEXT NOT NULL,
  mime_type    TEXT,
  size_bytes   BIGINT,
  uploaded_by  UUID NOT NULL REFERENCES profiles(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_documents_project
  ON project_documents(project_id, created_at DESC);

ALTER TABLE project_documents ENABLE ROW LEVEL SECURITY;

-- Any project member can see and add documents.
DROP POLICY IF EXISTS "Project members can view documents" ON project_documents;
CREATE POLICY "Project members can view documents"
  ON project_documents FOR SELECT
  TO authenticated
  USING (get_user_role_in_project(project_id) IS NOT NULL);

DROP POLICY IF EXISTS "Project members can upload documents" ON project_documents;
CREATE POLICY "Project members can upload documents"
  ON project_documents FOR INSERT
  TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND get_user_role_in_project(project_id) IS NOT NULL
  );

-- Uploader can rename/describe their own document.
DROP POLICY IF EXISTS "Uploader can update own documents" ON project_documents;
CREATE POLICY "Uploader can update own documents"
  ON project_documents FOR UPDATE
  TO authenticated
  USING (uploaded_by = auth.uid())
  WITH CHECK (uploaded_by = auth.uid());

-- Only the uploader or project leadership can remove a document.
DROP POLICY IF EXISTS "Uploader or leadership can delete documents" ON project_documents;
CREATE POLICY "Uploader or leadership can delete documents"
  ON project_documents FOR DELETE
  TO authenticated
  USING (
    uploaded_by = auth.uid()
    OR get_user_role_in_project(project_id) IN ('owner', 'project_manager')
  );

-- -------------------------------------------------------
-- Storage bucket (private: served through signed URLs)
-- -------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-documents',
  'project-documents',
  false,
  26214400, -- 25 MB
  ARRAY[
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp', 'image/heic',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv', 'text/plain',
    'application/acad', 'image/vnd.dwg', 'application/zip'
  ]
)
ON CONFLICT (id) DO UPDATE
  SET file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Members can upload project documents" ON storage.objects;
CREATE POLICY "Members can upload project documents"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'project-documents'
    AND get_user_role_in_project(((storage.foldername(name))[1])::uuid) IS NOT NULL
  );

DROP POLICY IF EXISTS "Members can read project documents" ON storage.objects;
CREATE POLICY "Members can read project documents"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'project-documents'
    AND get_user_role_in_project(((storage.foldername(name))[1])::uuid) IS NOT NULL
  );

DROP POLICY IF EXISTS "Members can delete project documents" ON storage.objects;
CREATE POLICY "Members can delete project documents"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'project-documents'
    AND get_user_role_in_project(((storage.foldername(name))[1])::uuid) IS NOT NULL
  );

-- -------------------------------------------------------
-- Notify the project team when a document is added
-- -------------------------------------------------------
CREATE OR REPLACE FUNCTION notify_document_uploaded()
RETURNS TRIGGER AS $$
DECLARE
  v_user_name TEXT;
  v_project_name TEXT;
BEGIN
  SELECT full_name INTO v_user_name FROM profiles WHERE id = NEW.uploaded_by;
  SELECT name INTO v_project_name FROM projects WHERE id = NEW.project_id;

  PERFORM notify_project_members(
    NEW.project_id,
    ARRAY['owner', 'project_manager', 'site_engineer', 'site_incharge'],
    'document_uploaded',
    'documents',
    'New Document — ' || NEW.name,
    COALESCE(v_user_name, 'Someone') || ' uploaded "' || NEW.name || '" to ' || COALESCE(v_project_name, 'the project'),
    jsonb_build_object('document_id', NEW.id, 'project_id', NEW.project_id)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS notify_on_document_uploaded ON project_documents;
CREATE TRIGGER notify_on_document_uploaded
  AFTER INSERT ON project_documents
  FOR EACH ROW EXECUTE FUNCTION notify_document_uploaded();
