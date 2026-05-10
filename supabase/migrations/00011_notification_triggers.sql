-- Helper: notify project members by role
CREATE OR REPLACE FUNCTION notify_project_members(
  p_project_id UUID,
  p_roles TEXT[],
  p_type notification_type,
  p_category notification_category,
  p_title TEXT,
  p_body TEXT,
  p_metadata JSONB DEFAULT '{}'
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO notifications (project_id, recipient_id, type, category, title, body, metadata)
  SELECT p_project_id, pm.user_id, p_type, p_category, p_title, p_body, p_metadata
  FROM project_members pm
  WHERE pm.project_id = p_project_id
    AND pm.role = ANY(p_roles);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 1. Task completed
CREATE OR REPLACE FUNCTION notify_task_completed()
RETURNS TRIGGER AS $$
DECLARE
  v_task_name TEXT;
  v_milestone_name TEXT;
  v_block_name TEXT;
  v_project_id UUID;
  v_user_name TEXT;
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
    SELECT ct.title, m.name, b.name, b.project_id
    INTO v_task_name, v_milestone_name, v_block_name, v_project_id
    FROM checklist_tasks ct
    JOIN milestones m ON m.id = ct.milestone_id
    JOIN blocks b ON b.id = m.block_id
    WHERE ct.id = NEW.id;

    SELECT full_name INTO v_user_name FROM profiles WHERE id = auth.uid();

    PERFORM notify_project_members(
      v_project_id,
      ARRAY['supervisor', 'site_engineer', 'site_incharge', 'project_manager'],
      'task_completed',
      'progress',
      'Task Completed — ' || v_task_name,
      v_task_name || ' in ' || v_block_name || ' marked complete by ' || COALESCE(v_user_name, 'Unknown'),
      jsonb_build_object('task_id', NEW.id, 'milestone', v_milestone_name, 'block', v_block_name)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER notify_on_task_completed
  AFTER UPDATE OF status ON checklist_tasks
  FOR EACH ROW EXECUTE FUNCTION notify_task_completed();

-- 2. Milestone completed
CREATE OR REPLACE FUNCTION notify_milestone_completed()
RETURNS TRIGGER AS $$
DECLARE
  v_block_name TEXT;
  v_project_id UUID;
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
    SELECT b.name, b.project_id INTO v_block_name, v_project_id
    FROM blocks b WHERE b.id = NEW.block_id;

    PERFORM notify_project_members(
      v_project_id,
      ARRAY['project_manager', 'site_incharge', 'site_engineer'],
      'milestone_completed',
      'progress',
      'Milestone Complete! — ' || NEW.name,
      NEW.name || ' in ' || v_block_name || ' is 100% done.',
      jsonb_build_object('milestone_id', NEW.id, 'block', v_block_name)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER notify_on_milestone_completed
  AFTER UPDATE OF status ON milestones
  FOR EACH ROW EXECUTE FUNCTION notify_milestone_completed();

-- 3. Low stock alert
CREATE OR REPLACE FUNCTION notify_low_stock()
RETURNS TRIGGER AS $$
DECLARE
  v_material_name TEXT;
  v_unit TEXT;
  v_threshold NUMERIC;
  v_project_id UUID;
  v_level TEXT;
BEGIN
  SELECT m.name, m.unit, m.reorder_threshold, pi.project_id
  INTO v_material_name, v_unit, v_threshold, v_project_id
  FROM materials m
  JOIN project_inventory pi ON pi.material_id = m.id
  WHERE pi.id = NEW.id;

  IF v_threshold IS NOT NULL AND NEW.available_qty <= v_threshold THEN
    v_level := CASE WHEN NEW.available_qty <= v_threshold * 0.5 THEN 'Critical' ELSE 'Low' END;

    PERFORM notify_project_members(
      v_project_id,
      ARRAY['project_manager', 'site_incharge', 'site_engineer'],
      'low_stock',
      'materials',
      v_level || ' Stock Alert — ' || v_material_name,
      v_material_name || ' is at ' || NEW.available_qty || ' ' || v_unit || '. Reorder level: ' || v_threshold,
      jsonb_build_object('material', v_material_name, 'qty', NEW.available_qty, 'threshold', v_threshold, 'level', v_level)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER notify_on_low_stock
  AFTER UPDATE OF available_qty ON project_inventory
  FOR EACH ROW EXECUTE FUNCTION notify_low_stock();

-- 4. Purchase request submitted
CREATE OR REPLACE FUNCTION notify_purchase_request()
RETURNS TRIGGER AS $$
DECLARE
  v_material_name TEXT;
  v_unit TEXT;
  v_user_name TEXT;
BEGIN
  SELECT m.name, m.unit INTO v_material_name, v_unit FROM materials m WHERE m.id = NEW.material_id;
  SELECT full_name INTO v_user_name FROM profiles WHERE id = NEW.requested_by;

  PERFORM notify_project_members(
    NEW.project_id,
    ARRAY['project_manager', 'site_incharge'],
    'purchase_request',
    'requests',
    'New Purchase Request — ' || v_material_name,
    COALESCE(v_user_name, 'Someone') || ' requested ' || NEW.quantity || ' ' || COALESCE(v_unit, 'units') || ' of ' || v_material_name || '. Urgency: ' || NEW.urgency,
    jsonb_build_object('material', v_material_name, 'qty', NEW.quantity, 'urgency', NEW.urgency)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER notify_on_purchase_request
  AFTER INSERT ON purchase_requests
  FOR EACH ROW EXECUTE FUNCTION notify_purchase_request();

-- 5. Daily log submitted
CREATE OR REPLACE FUNCTION notify_daily_log_submitted()
RETURNS TRIGGER AS $$
DECLARE
  v_user_name TEXT;
  v_project_name TEXT;
BEGIN
  IF NEW.status = 'submitted' AND (OLD.status IS NULL OR OLD.status != 'submitted') THEN
    SELECT full_name INTO v_user_name FROM profiles WHERE id = NEW.submitted_by;
    SELECT name INTO v_project_name FROM projects WHERE id = NEW.project_id;

    PERFORM notify_project_members(
      NEW.project_id,
      ARRAY['site_incharge', 'project_manager'],
      'attendance_submitted',
      'attendance',
      'Daily Log Submitted — ' || COALESCE(v_project_name, 'Project'),
      COALESCE(v_user_name, 'Someone') || ' submitted the daily log for ' || NEW.log_date,
      jsonb_build_object('log_date', NEW.log_date, 'submitted_by', v_user_name)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER notify_on_daily_log_submitted
  AFTER UPDATE OF status ON daily_logs
  FOR EACH ROW EXECUTE FUNCTION notify_daily_log_submitted();
