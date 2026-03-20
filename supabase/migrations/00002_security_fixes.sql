-- ============================================================
-- Security & correctness fixes
-- ============================================================

-- Fix 1: Prevent users from self-promoting their role.
-- Re-create the profile update policy with a WITH CHECK that locks
-- the role column to its current value.
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT role FROM profiles WHERE id = auth.uid()));

-- Fix 2: Reset actual_end when a milestone is reopened.
-- Previously the CASE never cleared the date on regression;
-- now NULL is written for any non-completed status.
CREATE OR REPLACE FUNCTION recalculate_milestone_progress()
RETURNS TRIGGER AS $$
DECLARE
  v_milestone_id UUID;
  v_total        INTEGER;
  v_completed    INTEGER;
  v_new_pct      NUMERIC(5, 2);
  v_new_status   milestone_status;
BEGIN
  v_milestone_id := COALESCE(NEW.milestone_id, OLD.milestone_id);

  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'completed')
  INTO v_total, v_completed
  FROM checklist_tasks
  WHERE milestone_id = v_milestone_id;

  IF v_total = 0 THEN
    v_new_pct := 0;
  ELSE
    v_new_pct := ROUND((v_completed::NUMERIC / v_total) * 100, 2);
  END IF;

  v_new_status := CASE
    WHEN v_new_pct = 0    THEN 'pending'::milestone_status
    WHEN v_new_pct = 100  THEN 'completed'::milestone_status
    ELSE                       'ongoing'::milestone_status
  END;

  UPDATE milestones
  SET
    progress_pct = v_new_pct,
    status       = v_new_status,
    actual_start = CASE
      WHEN v_new_status != 'pending' AND actual_start IS NULL THEN NOW()::DATE
      ELSE actual_start
    END,
    actual_end = CASE
      WHEN v_new_status = 'completed' THEN COALESCE(actual_end, NOW()::DATE)
      ELSE NULL
    END
  WHERE id = v_milestone_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Fix 3: Supervisors may only change task status, not other columns.
CREATE OR REPLACE FUNCTION enforce_supervisor_task_update()
RETURNS TRIGGER AS $$
DECLARE
  v_role TEXT;
BEGIN
  SELECT get_user_role_in_project(b.project_id) INTO v_role
  FROM milestones m
  JOIN blocks b ON b.id = m.block_id
  WHERE m.id = NEW.milestone_id;

  IF v_role = 'supervisor' THEN
    IF NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.sort_order IS DISTINCT FROM OLD.sort_order
       OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to
       OR NEW.milestone_id IS DISTINCT FROM OLD.milestone_id
    THEN
      RAISE EXCEPTION 'Supervisors can only update task status';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE TRIGGER enforce_supervisor_task_columns
  BEFORE UPDATE ON checklist_tasks
  FOR EACH ROW EXECUTE FUNCTION enforce_supervisor_task_update();
