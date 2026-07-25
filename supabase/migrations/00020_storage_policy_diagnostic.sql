-- Temporary diagnostic helper: lets the QA scripts read the live RLS policies on
-- storage.objects so a failing upload can be explained rather than guessed at.
-- Dropped again in a later migration.

CREATE OR REPLACE FUNCTION qa_storage_policies()
RETURNS TABLE (policyname TEXT, cmd TEXT, roles TEXT, qual TEXT, with_check TEXT)
AS $$
  SELECT
    p.policyname::TEXT,
    p.cmd::TEXT,
    array_to_string(p.roles, ',')::TEXT,
    COALESCE(p.qual, '')::TEXT,
    COALESCE(p.with_check, '')::TEXT
  FROM pg_policies p
  WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
  ORDER BY p.policyname
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_catalog;

REVOKE ALL ON FUNCTION qa_storage_policies() FROM anon, authenticated;
