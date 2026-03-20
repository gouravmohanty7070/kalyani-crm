-- ============================================================
-- Hardening: search_path, bootstrap role, FK indexes
-- ============================================================

-- Fix 1: Hardcode bootstrap role — drop the old trigger function
-- and recreate it so the role column is never user-controlled.
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    'supervisor'::user_role
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Fix 2: Add SET search_path = public to all SECURITY DEFINER functions.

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

CREATE OR REPLACE FUNCTION recalculate_block_progress()
RETURNS TRIGGER AS $$
DECLARE
  v_block_id  UUID;
  v_total     INTEGER;
  v_sum_pct   NUMERIC;
  v_new_pct   NUMERIC(5, 2);
BEGIN
  v_block_id := COALESCE(NEW.block_id, OLD.block_id);

  SELECT COUNT(*), COALESCE(SUM(progress_pct), 0)
  INTO v_total, v_sum_pct
  FROM milestones
  WHERE block_id = v_block_id;

  IF v_total = 0 THEN
    v_new_pct := 0;
  ELSE
    v_new_pct := ROUND(v_sum_pct / v_total, 2);
  END IF;

  UPDATE blocks SET progress_pct = v_new_pct WHERE id = v_block_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION recalculate_project_progress()
RETURNS TRIGGER AS $$
DECLARE
  v_project_id UUID;
  v_total      INTEGER;
  v_sum_pct    NUMERIC;
  v_new_pct    NUMERIC(5, 2);
BEGIN
  v_project_id := COALESCE(NEW.project_id, OLD.project_id);

  SELECT COUNT(*), COALESCE(SUM(progress_pct), 0)
  INTO v_total, v_sum_pct
  FROM blocks
  WHERE project_id = v_project_id;

  IF v_total = 0 THEN
    v_new_pct := 0;
  ELSE
    v_new_pct := ROUND(v_sum_pct / v_total, 2);
  END IF;

  UPDATE projects SET progress_pct = v_new_pct WHERE id = v_project_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION auto_add_project_creator()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO project_members (id, project_id, user_id, role)
  VALUES (gen_random_uuid(), NEW.id, NEW.created_by, 'owner');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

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

CREATE OR REPLACE FUNCTION get_user_role_in_project(p_project_id UUID)
RETURNS TEXT AS $$
  SELECT pm.role::TEXT
  FROM project_members pm
  WHERE pm.project_id = p_project_id
    AND pm.user_id = auth.uid()
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Fix 3: Missing FK indexes.
CREATE INDEX IF NOT EXISTS idx_purchase_requests_project_id ON purchase_requests(project_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_daily_log_id ON attendance_records(daily_log_id);
CREATE INDEX IF NOT EXISTS idx_daily_work_entries_daily_log_id ON daily_work_entries(daily_log_id);
