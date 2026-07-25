-- Revision #8: two-step checklist approval.
--   Supervisor  : pending -> ongoing   ("marked in progress")
--   Site incharge (and above): ongoing -> completed ("verified & completed")
-- Progress percentages continue to count only 'completed' tasks, so a
-- supervisor marking work in progress no longer inflates project progress.

ALTER TABLE checklist_tasks
  ADD COLUMN IF NOT EXISTS marked_by   UUID REFERENCES profiles(id),
  ADD COLUMN IF NOT EXISTS marked_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES profiles(id),
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

COMMENT ON COLUMN checklist_tasks.marked_by IS 'Who marked the task in progress (typically the site supervisor)';
COMMENT ON COLUMN checklist_tasks.verified_by IS 'Who verified and completed the task (site incharge or above)';

-- Resolve the acting user''s role for a given task.
CREATE OR REPLACE FUNCTION get_task_actor_role(p_task_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_role TEXT;
BEGIN
  SELECT get_user_role_in_project(b.project_id)
  INTO v_role
  FROM checklist_tasks ct
  JOIN milestones m ON m.id = ct.milestone_id
  JOIN blocks b ON b.id = m.block_id
  WHERE ct.id = p_task_id;

  RETURN v_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Enforce the hierarchy and stamp the audit columns.
CREATE OR REPLACE FUNCTION enforce_task_status_hierarchy()
RETURNS TRIGGER AS $$
DECLARE
  v_role TEXT;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  v_role := get_task_actor_role(NEW.id);

  -- Supervisors may only move work into progress, never sign it off.
  IF v_role = 'supervisor' AND NEW.status = 'completed' THEN
    RAISE EXCEPTION 'Supervisors can mark a task in progress only. A site incharge must verify and complete it.'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status = 'ongoing' THEN
    NEW.marked_by   := COALESCE(auth.uid(), NEW.marked_by);
    NEW.marked_at   := now();
    NEW.verified_by := NULL;
    NEW.verified_at := NULL;
  ELSIF NEW.status = 'completed' THEN
    NEW.verified_by := COALESCE(auth.uid(), NEW.verified_by);
    NEW.verified_at := now();
    -- Preserve who originally reported the work when it was skipped straight to done.
    NEW.marked_by   := COALESCE(NEW.marked_by, auth.uid());
    NEW.marked_at   := COALESCE(NEW.marked_at, now());
  ELSE -- back to pending
    NEW.marked_by   := NULL;
    NEW.marked_at   := NULL;
    NEW.verified_by := NULL;
    NEW.verified_at := NULL;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_enforce_task_status_hierarchy ON checklist_tasks;
CREATE TRIGGER trg_enforce_task_status_hierarchy
  BEFORE UPDATE OF status ON checklist_tasks
  FOR EACH ROW EXECUTE FUNCTION enforce_task_status_hierarchy();

-- Backfill: tasks already completed keep their existing completion metadata.
UPDATE checklist_tasks
SET verified_by = completed_by,
    verified_at = completed_at
WHERE status = 'completed'
  AND verified_at IS NULL
  AND completed_at IS NOT NULL;

-- Reordering a checklist is a harmless presentation change, so supervisors are
-- allowed to change sort_order. Everything else stays locked down for them.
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
       OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to
       OR NEW.milestone_id IS DISTINCT FROM OLD.milestone_id
    THEN
      RAISE EXCEPTION 'Supervisors can only update task status';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
