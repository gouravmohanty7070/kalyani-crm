-- Auto-insert project creator into project_members as owner.
-- Without this, the creator has no row in project_members and
-- get_user_role_in_project() returns NULL, blocking all RLS policies.

CREATE OR REPLACE FUNCTION auto_add_project_creator()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO project_members (id, project_id, user_id, role)
  VALUES (gen_random_uuid(), NEW.id, NEW.created_by, 'owner');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER add_creator_to_project_members
  AFTER INSERT ON projects
  FOR EACH ROW EXECUTE FUNCTION auto_add_project_creator();
