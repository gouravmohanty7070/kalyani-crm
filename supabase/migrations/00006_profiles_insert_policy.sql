-- Allow authenticated users to insert their own profile row.
-- This is normally handled by the handle_new_user trigger (SECURITY DEFINER),
-- but having an explicit INSERT policy lets the client-side code create the
-- profile as a fallback when the trigger was skipped (e.g. the user existed
-- in auth.users before the trigger was applied).
CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (id = auth.uid());
