-- Fix: "Members can view their project membership" policy queries project_members
-- from within a project_members RLS policy → infinite recursion (42P17).
-- Replace the self-referencing EXISTS with get_user_role_in_project() which is
-- SECURITY DEFINER and therefore bypasses RLS entirely.

DROP POLICY IF EXISTS "Members can view their project membership" ON project_members;

CREATE POLICY "Members can view their project membership"
  ON project_members FOR SELECT
  USING (
    user_id = auth.uid()
    OR get_user_role_in_project(project_id) IN ('owner', 'project_manager')
  );
