-- ============================================================
-- Fix RLS infinite recursion on profiles + supervisor allowlist
-- ============================================================

-- Helper: read the current user's role without triggering RLS recursion.
-- SECURITY DEFINER bypasses RLS so the function can read profiles freely.
CREATE OR REPLACE FUNCTION get_current_user_role()
RETURNS TEXT AS $$
  SELECT role::TEXT FROM profiles WHERE id = auth.uid()
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- Fix 1a: update policy — use helper instead of correlated subquery.
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role::TEXT = get_current_user_role());

-- Fix 1b: select policy — use helper instead of EXISTS subquery.
DROP POLICY IF EXISTS "Owners and PMs can view all profiles" ON profiles;
CREATE POLICY "Owners and PMs can view all profiles"
  ON profiles FOR SELECT
  USING (
    get_current_user_role() IN ('owner', 'project_manager')
  );

-- Fix 2: supervisor column guard — replace denylist with allowlist.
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
    IF to_jsonb(NEW) - ARRAY['status', 'updated_at']
       IS DISTINCT FROM
       to_jsonb(OLD) - ARRAY['status', 'updated_at']
    THEN
      RAISE EXCEPTION 'Supervisors can only update task status';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
