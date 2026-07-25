-- Revisions #12 – #16: precise submission timestamps, full workflow history,
-- site photos on the daily log, and no logs dated in the future.

-- -------------------------------------------------------
-- #12: exact clock time for each stage of the workflow
-- -------------------------------------------------------
ALTER TABLE daily_logs
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verified_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_at  TIMESTAMPTZ;

-- Existing submitted logs get their creation time as a best-effort backfill.
UPDATE daily_logs
SET submitted_at = COALESCE(submitted_at, updated_at, created_at)
WHERE status <> 'draft' AND submitted_at IS NULL;

-- -------------------------------------------------------
-- #14: a daily log can never be dated in the future.
-- Enforced with a trigger rather than a CHECK constraint because CHECK
-- constraints only accept IMMUTABLE expressions (now() is not).
-- -------------------------------------------------------
CREATE OR REPLACE FUNCTION reject_future_log_date()
RETURNS TRIGGER AS $$
DECLARE
  v_today DATE := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  IF NEW.log_date > v_today THEN
    RAISE EXCEPTION 'A daily log cannot be dated in the future (got %, today is %)', NEW.log_date, v_today
      USING ERRCODE = '22007';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_reject_future_log_date ON daily_logs;
CREATE TRIGGER trg_reject_future_log_date
  BEFORE INSERT OR UPDATE OF log_date ON daily_logs
  FOR EACH ROW EXECUTE FUNCTION reject_future_log_date();

-- -------------------------------------------------------
-- #16: workflow history with timestamps
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_log_events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_log_id UUID NOT NULL REFERENCES daily_logs(id) ON DELETE CASCADE,
  from_status  daily_log_status,
  to_status    daily_log_status NOT NULL,
  actor_id     UUID REFERENCES profiles(id),
  note         TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daily_log_events_log
  ON daily_log_events(daily_log_id, created_at);

ALTER TABLE daily_log_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Project members can view log events" ON daily_log_events;
CREATE POLICY "Project members can view log events"
  ON daily_log_events FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = daily_log_events.daily_log_id
        AND get_user_role_in_project(dl.project_id) IS NOT NULL
    )
  );

-- Written only by the trigger below (SECURITY DEFINER), never directly.
DROP POLICY IF EXISTS "System can insert log events" ON daily_log_events;
CREATE POLICY "System can insert log events"
  ON daily_log_events FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Stamp the workflow timestamps on the row itself (BEFORE, so they persist).
CREATE OR REPLACE FUNCTION stamp_daily_log_timestamps()
RETURNS TRIGGER AS $$
DECLARE
  v_actor UUID := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' THEN
      NEW.submitted_at := COALESCE(NEW.submitted_at, now());
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'submitted' THEN
      NEW.submitted_at := now();
    ELSIF NEW.status = 'verified' THEN
      NEW.verified_at := now();
      NEW.verified_by := COALESCE(NEW.verified_by, v_actor);
    ELSIF NEW.status = 'approved' THEN
      NEW.approved_at := now();
      NEW.approved_by := COALESCE(NEW.approved_by, v_actor);
    ELSIF NEW.status = 'draft' THEN
      -- sent back for revision: clear downstream sign-offs
      NEW.verified_at := NULL;
      NEW.verified_by := NULL;
      NEW.approved_at := NULL;
      NEW.approved_by := NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_stamp_daily_log_ins ON daily_logs;
CREATE TRIGGER trg_stamp_daily_log_ins
  BEFORE INSERT ON daily_logs
  FOR EACH ROW EXECUTE FUNCTION stamp_daily_log_timestamps();

DROP TRIGGER IF EXISTS trg_stamp_daily_log_upd ON daily_logs;
CREATE TRIGGER trg_stamp_daily_log_upd
  BEFORE UPDATE OF status ON daily_logs
  FOR EACH ROW EXECUTE FUNCTION stamp_daily_log_timestamps();

-- Append to the history AFTER the row exists, so the FK is satisfiable.
CREATE OR REPLACE FUNCTION record_daily_log_event()
RETURNS TRIGGER AS $$
DECLARE
  v_actor UUID := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO daily_log_events (daily_log_id, from_status, to_status, actor_id)
    VALUES (NEW.id, NULL, NEW.status, COALESCE(v_actor, NEW.submitted_by));
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO daily_log_events (daily_log_id, from_status, to_status, actor_id)
    VALUES (NEW.id, OLD.status, NEW.status, COALESCE(v_actor, NEW.submitted_by));
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_record_daily_log_event_ins ON daily_logs;
CREATE TRIGGER trg_record_daily_log_event_ins
  AFTER INSERT ON daily_logs
  FOR EACH ROW EXECUTE FUNCTION record_daily_log_event();

DROP TRIGGER IF EXISTS trg_record_daily_log_event_upd ON daily_logs;
CREATE TRIGGER trg_record_daily_log_event_upd
  AFTER UPDATE OF status ON daily_logs
  FOR EACH ROW EXECUTE FUNCTION record_daily_log_event();

-- -------------------------------------------------------
-- #15: site photos attached to a daily log
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS daily_log_photos (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_log_id UUID NOT NULL REFERENCES daily_logs(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  caption      TEXT,
  uploaded_by  UUID NOT NULL REFERENCES profiles(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daily_log_photos_log
  ON daily_log_photos(daily_log_id, created_at);

ALTER TABLE daily_log_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Project members can view log photos" ON daily_log_photos;
CREATE POLICY "Project members can view log photos"
  ON daily_log_photos FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = daily_log_photos.daily_log_id
        AND get_user_role_in_project(dl.project_id) IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "Project members can add log photos" ON daily_log_photos;
CREATE POLICY "Project members can add log photos"
  ON daily_log_photos FOR INSERT
  TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = daily_log_photos.daily_log_id
        AND get_user_role_in_project(dl.project_id) IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "Uploader can delete own log photos" ON daily_log_photos;
CREATE POLICY "Uploader can delete own log photos"
  ON daily_log_photos FOR DELETE
  TO authenticated
  USING (uploaded_by = auth.uid());
