-- Revision #6: notifications never reached the owner.
--
-- Root cause: notify_project_members() filters project_members by role, and
-- 'owner' was missing from every single role array passed by the triggers, so
-- owners were silently excluded from all notifications.
--
-- This migration:
--   * adds 'owner' to every recipient list
--   * stops notifying the person who performed the action
--   * adds notifications for the two-step checklist flow and log approvals

-- Skip the actor so people don't get pinged about their own actions.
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
    AND pm.role = ANY(p_roles)
    AND (auth.uid() IS NULL OR pm.user_id <> auth.uid());
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 1. Task marked in progress (supervisor) -> site incharge needs to verify
CREATE OR REPLACE FUNCTION notify_task_in_progress()
RETURNS TRIGGER AS $$
DECLARE
  v_milestone_name TEXT;
  v_block_name TEXT;
  v_project_id UUID;
  v_user_name TEXT;
BEGIN
  IF NEW.status = 'ongoing' AND (OLD.status IS NULL OR OLD.status <> 'ongoing') THEN
    SELECT m.name, b.name, b.project_id
    INTO v_milestone_name, v_block_name, v_project_id
    FROM milestones m
    JOIN blocks b ON b.id = m.block_id
    WHERE m.id = NEW.milestone_id;

    SELECT full_name INTO v_user_name FROM profiles WHERE id = COALESCE(NEW.marked_by, auth.uid());

    PERFORM notify_project_members(
      v_project_id,
      ARRAY['owner', 'project_manager', 'site_engineer', 'site_incharge'],
      'task_in_progress',
      'progress',
      'Needs Verification — ' || NEW.title,
      COALESCE(v_user_name, 'A supervisor') || ' marked "' || NEW.title || '" in progress (' ||
        COALESCE(v_block_name, 'block') || ' / ' || COALESCE(v_milestone_name, 'milestone') ||
        '). Verify to complete it.',
      jsonb_build_object(
        'task_id', NEW.id,
        'milestone_id', NEW.milestone_id,
        'milestone', v_milestone_name,
        'block', v_block_name
      )
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS notify_on_task_in_progress ON checklist_tasks;
CREATE TRIGGER notify_on_task_in_progress
  AFTER UPDATE OF status ON checklist_tasks
  FOR EACH ROW EXECUTE FUNCTION notify_task_in_progress();

-- 2. Task completed / verified — now includes the owner
CREATE OR REPLACE FUNCTION notify_task_completed()
RETURNS TRIGGER AS $$
DECLARE
  v_milestone_name TEXT;
  v_block_name TEXT;
  v_project_id UUID;
  v_user_name TEXT;
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status <> 'completed') THEN
    SELECT m.name, b.name, b.project_id
    INTO v_milestone_name, v_block_name, v_project_id
    FROM milestones m
    JOIN blocks b ON b.id = m.block_id
    WHERE m.id = NEW.milestone_id;

    SELECT full_name INTO v_user_name FROM profiles WHERE id = COALESCE(NEW.verified_by, auth.uid());

    PERFORM notify_project_members(
      v_project_id,
      ARRAY['owner', 'project_manager', 'site_engineer', 'site_incharge', 'supervisor'],
      'task_completed',
      'progress',
      'Task Verified — ' || NEW.title,
      '"' || NEW.title || '" in ' || COALESCE(v_block_name, 'block') || ' / ' ||
        COALESCE(v_milestone_name, 'milestone') || ' was verified and completed by ' ||
        COALESCE(v_user_name, 'a site incharge') || '.',
      jsonb_build_object(
        'task_id', NEW.id,
        'milestone_id', NEW.milestone_id,
        'milestone', v_milestone_name,
        'block', v_block_name
      )
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3. Milestone completed — now includes the owner
CREATE OR REPLACE FUNCTION notify_milestone_completed()
RETURNS TRIGGER AS $$
DECLARE
  v_block_name TEXT;
  v_project_id UUID;
BEGIN
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status <> 'completed') THEN
    SELECT b.name, b.project_id INTO v_block_name, v_project_id
    FROM blocks b WHERE b.id = NEW.block_id;

    PERFORM notify_project_members(
      v_project_id,
      ARRAY['owner', 'project_manager', 'site_incharge', 'site_engineer', 'supervisor'],
      'milestone_completed',
      'progress',
      'Milestone Complete — ' || NEW.name,
      NEW.name || ' in ' || COALESCE(v_block_name, 'block') || ' is 100% done.',
      jsonb_build_object('milestone_id', NEW.id, 'block', v_block_name)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 4. Low stock — now includes the owner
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
      ARRAY['owner', 'project_manager', 'site_incharge', 'site_engineer'],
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

-- 5. Purchase request — now includes the owner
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
    ARRAY['owner', 'project_manager', 'site_incharge'],
    'purchase_request',
    'requests',
    'New Purchase Request — ' || v_material_name,
    COALESCE(v_user_name, 'Someone') || ' requested ' || NEW.quantity || ' ' ||
      COALESCE(v_unit, 'units') || ' of ' || v_material_name || '. Urgency: ' || NEW.urgency,
    jsonb_build_object('material', v_material_name, 'qty', NEW.quantity, 'urgency', NEW.urgency)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 6. Material issued to a block/milestone (revision #17 visibility)
CREATE OR REPLACE FUNCTION notify_material_issued()
RETURNS TRIGGER AS $$
DECLARE
  v_material_name TEXT;
  v_unit TEXT;
  v_project_id UUID;
  v_block_name TEXT;
  v_milestone_name TEXT;
  v_user_name TEXT;
  v_where TEXT;
BEGIN
  IF NEW.type <> 'issued' THEN
    RETURN NEW;
  END IF;

  SELECT m.name, m.unit, pi.project_id
  INTO v_material_name, v_unit, v_project_id
  FROM project_inventory pi
  JOIN materials m ON m.id = pi.material_id
  WHERE pi.id = NEW.project_inventory_id;

  SELECT name INTO v_block_name FROM blocks WHERE id = NEW.block_id;
  SELECT name INTO v_milestone_name FROM milestones WHERE id = NEW.milestone_id;
  SELECT full_name INTO v_user_name FROM profiles WHERE id = NEW.logged_by;

  v_where := COALESCE(
    NULLIF(CONCAT_WS(' / ', v_block_name, v_milestone_name), ''),
    'general site use'
  );

  PERFORM notify_project_members(
    v_project_id,
    ARRAY['owner', 'project_manager', 'site_incharge'],
    'material_issued',
    'materials',
    'Material Issued — ' || v_material_name,
    NEW.quantity || ' ' || COALESCE(v_unit, 'units') || ' of ' || v_material_name ||
      ' issued to ' || v_where || ' by ' || COALESCE(v_user_name, 'someone') || '.',
    jsonb_build_object(
      'material', v_material_name,
      'qty', NEW.quantity,
      'block', v_block_name,
      'milestone', v_milestone_name
    )
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS notify_on_material_issued ON material_transactions;
CREATE TRIGGER notify_on_material_issued
  AFTER INSERT ON material_transactions
  FOR EACH ROW EXECUTE FUNCTION notify_material_issued();

-- 7. Daily log submitted / verified / approved — full workflow coverage
CREATE OR REPLACE FUNCTION notify_daily_log_submitted()
RETURNS TRIGGER AS $$
DECLARE
  v_user_name TEXT;
  v_project_name TEXT;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  SELECT name INTO v_project_name FROM projects WHERE id = NEW.project_id;

  IF NEW.status = 'submitted' THEN
    SELECT full_name INTO v_user_name FROM profiles WHERE id = NEW.submitted_by;
    PERFORM notify_project_members(
      NEW.project_id,
      ARRAY['owner', 'project_manager', 'site_incharge', 'site_engineer'],
      'attendance_submitted',
      'attendance',
      'Daily Log Submitted — ' || COALESCE(v_project_name, 'Project'),
      COALESCE(v_user_name, 'Someone') || ' submitted the daily log for ' ||
        to_char(NEW.log_date, 'DD Mon YYYY') || '. Awaiting verification.',
      jsonb_build_object('log_date', NEW.log_date, 'daily_log_id', NEW.id)
    );

  ELSIF NEW.status = 'verified' THEN
    SELECT full_name INTO v_user_name FROM profiles WHERE id = NEW.verified_by;
    PERFORM notify_project_members(
      NEW.project_id,
      ARRAY['owner', 'project_manager'],
      'log_verified',
      'attendance',
      'Daily Log Verified — ' || COALESCE(v_project_name, 'Project'),
      COALESCE(v_user_name, 'A site incharge') || ' verified the log for ' ||
        to_char(NEW.log_date, 'DD Mon YYYY') || '. Ready for approval.',
      jsonb_build_object('log_date', NEW.log_date, 'daily_log_id', NEW.id)
    );

  ELSIF NEW.status = 'approved' THEN
    SELECT full_name INTO v_user_name FROM profiles WHERE id = NEW.approved_by;
    PERFORM notify_project_members(
      NEW.project_id,
      ARRAY['owner', 'project_manager', 'site_incharge', 'site_engineer', 'supervisor'],
      'log_approved',
      'attendance',
      'Daily Log Approved — ' || COALESCE(v_project_name, 'Project'),
      'The log for ' || to_char(NEW.log_date, 'DD Mon YYYY') || ' was approved by ' ||
        COALESCE(v_user_name, 'management') || '.',
      jsonb_build_object('log_date', NEW.log_date, 'daily_log_id', NEW.id)
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Make sure realtime delivery is on for the notifications table.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
  END IF;
END $$;
