-- Bridge in-app notifications → phone Web Push.
--
-- When a row is inserted into `notifications`, fire an async HTTP POST to the
-- Next.js /api/push/send endpoint via pg_net. Secrets live in app_config so the
-- migration itself never hard-codes production URLs or keys.
--
-- Populate after migrate:
--   npx tsx scripts/setup-push-webhook.ts

-- pg_net ships in the `net` schema on hosted Supabase.
CREATE EXTENSION IF NOT EXISTS pg_net;

CREATE TABLE IF NOT EXISTS app_config (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;

-- No policies for authenticated/anon — only service_role / SECURITY DEFINER
-- functions can read these secrets.
REVOKE ALL ON TABLE app_config FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE app_config TO service_role;

CREATE OR REPLACE FUNCTION dispatch_push_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, net
AS $$
DECLARE
  v_url    TEXT;
  v_secret TEXT;
BEGIN
  SELECT value INTO v_url    FROM app_config WHERE key = 'push_send_url';
  SELECT value INTO v_secret FROM app_config WHERE key = 'push_webhook_secret';

  -- Not configured yet (local first boot, or setup script not run).
  IF v_url IS NULL OR v_secret IS NULL OR length(v_url) = 0 OR length(v_secret) = 0 THEN
    RETURN NEW;
  END IF;

  PERFORM net.http_post(
    url := v_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    body := jsonb_build_object(
      'userId', NEW.recipient_id,
      'title',  NEW.title,
      'body',   NEW.body,
      'record', jsonb_build_object(
        'id',           NEW.id,
        'project_id',   NEW.project_id,
        'recipient_id', NEW.recipient_id,
        'title',        NEW.title,
        'body',         NEW.body,
        'metadata',     COALESCE(NEW.metadata, '{}'::jsonb)
      )
    ),
    timeout_milliseconds := 5000
  );

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Never let a push failure roll back the notification insert.
    RAISE WARNING 'dispatch_push_notification failed (%): %', SQLSTATE, SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dispatch_push_notification ON notifications;
CREATE TRIGGER trg_dispatch_push_notification
  AFTER INSERT ON notifications
  FOR EACH ROW
  EXECUTE FUNCTION dispatch_push_notification();

REVOKE ALL ON FUNCTION dispatch_push_notification() FROM PUBLIC, anon, authenticated;
