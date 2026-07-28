-- Stamp completed_at / completed_by so completion can be charted over time.
--
-- The two-step sign-off added in 00014 records marked_at and verified_at but
-- left completed_at untouched, so every one of the completed tasks in
-- production had a NULL completion timestamp and "tasks completed per week"
-- had nothing to plot.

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
    NEW.marked_by    := COALESCE(auth.uid(), NEW.marked_by);
    NEW.marked_at    := now();
    NEW.verified_by  := NULL;
    NEW.verified_at  := NULL;
    NEW.completed_by := NULL;
    NEW.completed_at := NULL;
  ELSIF NEW.status = 'completed' THEN
    NEW.verified_by  := COALESCE(auth.uid(), NEW.verified_by);
    NEW.verified_at  := now();
    -- completed_* mirrors verified_* : the site incharge's verification *is*
    -- the completion event. Kept as its own column because progress reporting
    -- and the analytics timeline both read it.
    NEW.completed_by := NEW.verified_by;
    NEW.completed_at := NEW.verified_at;
    -- Preserve who originally reported the work when it was skipped straight to done.
    NEW.marked_by    := COALESCE(NEW.marked_by, auth.uid());
    NEW.marked_at    := COALESCE(NEW.marked_at, now());
  ELSE -- back to pending
    NEW.marked_by    := NULL;
    NEW.marked_at    := NULL;
    NEW.verified_by  := NULL;
    NEW.verified_at  := NULL;
    NEW.completed_by := NULL;
    NEW.completed_at := NULL;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Backfill. Tasks verified after 00014 get their exact verification time;
-- older ones fall back to the row's last update, which is the closest record
-- of when they were signed off.
UPDATE checklist_tasks
SET completed_at = COALESCE(verified_at, updated_at),
    completed_by = COALESCE(completed_by, verified_by)
WHERE status = 'completed'
  AND completed_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_checklist_tasks_completed_at
  ON checklist_tasks(completed_at DESC)
  WHERE completed_at IS NOT NULL;

-- Milestone target dates drive the schedule-variance analytics. They were
-- never populated, so make the intent explicit for anyone reading the schema.
COMMENT ON COLUMN milestones.planned_start IS 'Target start date, entered by PM/incharge; powers schedule variance reporting';
COMMENT ON COLUMN milestones.planned_end IS 'Target completion date, entered by PM/incharge; powers overdue and variance reporting';
