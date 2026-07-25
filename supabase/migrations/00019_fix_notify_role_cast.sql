-- Fixes the actual root cause behind revision #6.
--
-- notify_project_members() compares project_members.role (type user_role) with
-- p_roles (type text[]) using `pm.role = ANY(p_roles)`. Postgres has no
-- `user_role = text` operator, so the function has always raised
--   ERROR: operator does not exist: user_role = text
-- Because the notification triggers fire AFTER UPDATE, that error aborted the
-- whole statement: marking a checklist task complete failed in production, and
-- no notification was ever delivered to anybody.
--
-- Two changes:
--   1. Cast the enum to text so the comparison actually works.
--   2. Never let a notification problem block real site work — a failure here
--      is now logged as a warning instead of rolling back the caller's write.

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
    AND pm.role::TEXT = ANY(p_roles)
    AND (auth.uid() IS NULL OR pm.user_id <> auth.uid());
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'notify_project_members failed (%): %', SQLSTATE, SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
