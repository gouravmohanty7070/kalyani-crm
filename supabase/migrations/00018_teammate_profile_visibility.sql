-- Supporting fix for revisions #13 and #17 ("details must be clear").
--
-- profiles could only be read by yourself, or by owners / project managers.
-- Everyone else therefore saw "Unknown user" wherever the app shows who did
-- something: daily log sign-offs, material transaction loggers, team lists.
--
-- Allow reading the profile of anyone you share a project with. The lookup runs
-- through a SECURITY DEFINER helper so it reads project_members directly and
-- cannot recurse back into the profiles policies.

CREATE OR REPLACE FUNCTION shares_project_with_current_user(p_user_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1
    FROM project_members mine
    JOIN project_members theirs ON theirs.project_id = mine.project_id
    WHERE mine.user_id = auth.uid()
      AND theirs.user_id = p_user_id
  )
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

DROP POLICY IF EXISTS "Members can view teammate profiles" ON profiles;
CREATE POLICY "Members can view teammate profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (shares_project_with_current_user(id));
