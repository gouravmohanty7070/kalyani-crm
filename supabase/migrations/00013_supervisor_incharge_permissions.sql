-- Revision #9 + #10: let supervisors and site incharges create blocks,
-- milestones and checklist tasks (and upload photos), without granting DELETE.
--
-- Existing "FOR ALL" policies for owner / project_manager / site_engineer are
-- left untouched; RLS policies are permissive, so the grants below are additive.

-- -------------------------------------------------------
-- BLOCKS: insert + update (no delete)
-- -------------------------------------------------------
DROP POLICY IF EXISTS "Supervisor/Incharge can create blocks" ON blocks;
CREATE POLICY "Supervisor/Incharge can create blocks"
  ON blocks FOR INSERT
  TO authenticated
  WITH CHECK (
    get_user_role_in_project(project_id) IN ('supervisor', 'site_incharge')
  );

DROP POLICY IF EXISTS "Supervisor/Incharge can update blocks" ON blocks;
CREATE POLICY "Supervisor/Incharge can update blocks"
  ON blocks FOR UPDATE
  TO authenticated
  USING (
    get_user_role_in_project(project_id) IN ('supervisor', 'site_incharge')
  )
  WITH CHECK (
    get_user_role_in_project(project_id) IN ('supervisor', 'site_incharge')
  );

-- -------------------------------------------------------
-- MILESTONES: insert + update (no delete)
-- -------------------------------------------------------
DROP POLICY IF EXISTS "Supervisor/Incharge can create milestones" ON milestones;
CREATE POLICY "Supervisor/Incharge can create milestones"
  ON milestones FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM blocks b
      WHERE b.id = milestones.block_id
        AND get_user_role_in_project(b.project_id) IN ('supervisor', 'site_incharge')
    )
  );

DROP POLICY IF EXISTS "Supervisor/Incharge can update milestones" ON milestones;
CREATE POLICY "Supervisor/Incharge can update milestones"
  ON milestones FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM blocks b
      WHERE b.id = milestones.block_id
        AND get_user_role_in_project(b.project_id) IN ('supervisor', 'site_incharge')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM blocks b
      WHERE b.id = milestones.block_id
        AND get_user_role_in_project(b.project_id) IN ('supervisor', 'site_incharge')
    )
  );

-- -------------------------------------------------------
-- CHECKLIST_TASKS: supervisor can insert (already could update status)
-- -------------------------------------------------------
DROP POLICY IF EXISTS "Supervisor can create tasks" ON checklist_tasks;
CREATE POLICY "Supervisor can create tasks"
  ON checklist_tasks FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM milestones m
      JOIN blocks b ON b.id = m.block_id
      WHERE m.id = checklist_tasks.milestone_id
        AND get_user_role_in_project(b.project_id) = 'supervisor'
    )
  );

-- The pre-existing "Supervisor can update task status" policy has no
-- WITH CHECK clause, which makes UPDATE ... RETURNING behave inconsistently.
-- Recreate it with an explicit WITH CHECK.
DROP POLICY IF EXISTS "Supervisor can update task status" ON checklist_tasks;
CREATE POLICY "Supervisor can update task status"
  ON checklist_tasks FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM milestones m
      JOIN blocks b ON b.id = m.block_id
      WHERE m.id = checklist_tasks.milestone_id
        AND get_user_role_in_project(b.project_id) = 'supervisor'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM milestones m
      JOIN blocks b ON b.id = m.block_id
      WHERE m.id = checklist_tasks.milestone_id
        AND get_user_role_in_project(b.project_id) = 'supervisor'
    )
  );

-- -------------------------------------------------------
-- Close a privilege hole: create_block_with_defaults() is SECURITY DEFINER
-- and performs no authorisation check, so any authenticated user could add
-- blocks to any project. Running it as SECURITY INVOKER makes the RLS
-- policies above the single source of truth for who may create structure.
-- -------------------------------------------------------
ALTER FUNCTION create_block_with_defaults(UUID, TEXT, INTEGER) SECURITY INVOKER;
