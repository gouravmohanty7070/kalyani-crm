-- qa_storage_policies() is a SECURITY DEFINER function that reads pg_policies,
-- so it must not be reachable from the browser. Postgres grants EXECUTE to
-- PUBLIC on new functions by default, and revoking from anon/authenticated
-- alone does not remove that, so revoke PUBLIC explicitly. Only service_role
-- (and superusers) can call it after this.

REVOKE ALL ON FUNCTION qa_storage_policies() FROM PUBLIC;
REVOKE ALL ON FUNCTION qa_storage_policies() FROM anon;
REVOKE ALL ON FUNCTION qa_storage_policies() FROM authenticated;
GRANT EXECUTE ON FUNCTION qa_storage_policies() TO service_role;
