-- ============================================================
-- Kalyani CRM — Initial Schema
-- ============================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM (
  'owner',
  'project_manager',
  'site_engineer',
  'site_incharge',
  'supervisor'
);

CREATE TYPE project_status AS ENUM (
  'planning',
  'active',
  'on_hold',
  'completed'
);

CREATE TYPE milestone_status AS ENUM (
  'pending',
  'ongoing',
  'completed'
);

CREATE TYPE task_status AS ENUM (
  'pending',
  'ongoing',
  'completed'
);

CREATE TYPE material_category AS ENUM (
  'running',
  'reusable'
);

CREATE TYPE transaction_type AS ENUM (
  'received',
  'issued',
  'returned',
  'adjusted'
);

CREATE TYPE purchase_urgency AS ENUM (
  'low',
  'medium',
  'high'
);

CREATE TYPE purchase_status AS ENUM (
  'pending',
  'approved',
  'rejected'
);

CREATE TYPE daily_log_status AS ENUM (
  'draft',
  'submitted',
  'verified',
  'approved'
);

-- ============================================================
-- PROFILES (extends auth.users)
-- ============================================================

CREATE TABLE profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name   TEXT NOT NULL,
  phone       TEXT,
  role        user_role NOT NULL DEFAULT 'supervisor',
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile on new user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    'supervisor'::user_role
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- PROJECTS
-- ============================================================

CREATE TABLE projects (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT NOT NULL,
  location          TEXT,
  client_name       TEXT,
  start_date        DATE,
  expected_end_date DATE,
  budget            NUMERIC(15, 2),
  status            project_status NOT NULL DEFAULT 'planning',
  progress_pct      NUMERIC(5, 2) NOT NULL DEFAULT 0,
  created_by        UUID NOT NULL REFERENCES profiles(id),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PROJECT MEMBERS
-- ============================================================

CREATE TABLE project_members (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role        user_role NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, user_id)
);

-- ============================================================
-- BLOCKS
-- ============================================================

CREATE TABLE blocks (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  progress_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- MILESTONES
-- ============================================================

CREATE TABLE milestones (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  block_id       UUID NOT NULL REFERENCES blocks(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  sort_order     INTEGER NOT NULL DEFAULT 0,
  planned_start  DATE,
  planned_end    DATE,
  actual_start   DATE,
  actual_end     DATE,
  progress_pct   NUMERIC(5, 2) NOT NULL DEFAULT 0,
  status         milestone_status NOT NULL DEFAULT 'pending',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- CHECKLIST TASKS
-- ============================================================

CREATE TABLE checklist_tasks (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  milestone_id UUID NOT NULL REFERENCES milestones(id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  description  TEXT,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  status       task_status NOT NULL DEFAULT 'pending',
  assigned_to  UUID REFERENCES profiles(id),
  completed_at TIMESTAMPTZ,
  completed_by UUID REFERENCES profiles(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TASK PHOTOS
-- ============================================================

CREATE TABLE task_photos (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id      UUID NOT NULL REFERENCES checklist_tasks(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  caption      TEXT,
  uploaded_by  UUID NOT NULL REFERENCES profiles(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- MATERIALS
-- ============================================================

CREATE TABLE materials (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name               TEXT NOT NULL,
  category           material_category NOT NULL DEFAULT 'running',
  unit               TEXT NOT NULL,
  reorder_threshold  NUMERIC(10, 2),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PROJECT INVENTORY
-- ============================================================

CREATE TABLE project_inventory (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id    UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  material_id   UUID NOT NULL REFERENCES materials(id),
  available_qty NUMERIC(10, 2) NOT NULL DEFAULT 0,
  used_qty      NUMERIC(10, 2) NOT NULL DEFAULT 0,
  UNIQUE (project_id, material_id)
);

-- ============================================================
-- MATERIAL TRANSACTIONS
-- ============================================================

CREATE TABLE material_transactions (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_inventory_id UUID NOT NULL REFERENCES project_inventory(id),
  type                 transaction_type NOT NULL,
  quantity             NUMERIC(10, 2) NOT NULL,
  block_id             UUID REFERENCES blocks(id),
  milestone_id         UUID REFERENCES milestones(id),
  photo_path           TEXT,
  notes                TEXT,
  logged_by            UUID NOT NULL REFERENCES profiles(id),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PURCHASE REQUESTS
-- ============================================================

CREATE TABLE purchase_requests (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID NOT NULL REFERENCES projects(id),
  material_id  UUID NOT NULL REFERENCES materials(id),
  quantity     NUMERIC(10, 2) NOT NULL,
  urgency      purchase_urgency NOT NULL DEFAULT 'medium',
  status       purchase_status NOT NULL DEFAULT 'pending',
  requested_by UUID NOT NULL REFERENCES profiles(id),
  approved_by  UUID REFERENCES profiles(id),
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- DAILY LOGS
-- ============================================================

CREATE TABLE daily_logs (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID NOT NULL REFERENCES projects(id),
  log_date     DATE NOT NULL,
  weather      TEXT,
  summary      TEXT,
  submitted_by UUID NOT NULL REFERENCES profiles(id),
  verified_by  UUID REFERENCES profiles(id),
  approved_by  UUID REFERENCES profiles(id),
  status       daily_log_status NOT NULL DEFAULT 'draft',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, log_date, submitted_by)
);

-- ============================================================
-- ATTENDANCE RECORDS
-- ============================================================

CREATE TABLE attendance_records (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_log_id UUID NOT NULL REFERENCES daily_logs(id) ON DELETE CASCADE,
  worker_type  TEXT NOT NULL,
  count        INTEGER NOT NULL,
  notes        TEXT
);

-- ============================================================
-- DAILY WORK ENTRIES
-- ============================================================

CREATE TABLE daily_work_entries (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_log_id UUID NOT NULL REFERENCES daily_logs(id) ON DELETE CASCADE,
  block_id     UUID REFERENCES blocks(id),
  milestone_id UUID REFERENCES milestones(id),
  description  TEXT NOT NULL,
  photo_paths  TEXT[] NOT NULL DEFAULT '{}',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_projects_created_by ON projects(created_by);
CREATE INDEX idx_projects_status ON projects(status);

CREATE INDEX idx_project_members_project_id ON project_members(project_id);
CREATE INDEX idx_project_members_user_id ON project_members(user_id);

CREATE INDEX idx_blocks_project_sort ON blocks(project_id, sort_order);

CREATE INDEX idx_milestones_block_sort ON milestones(block_id, sort_order);

CREATE INDEX idx_checklist_tasks_milestone_sort ON checklist_tasks(milestone_id, sort_order);
CREATE INDEX idx_checklist_tasks_status ON checklist_tasks(status);

CREATE INDEX idx_project_inventory_project_material ON project_inventory(project_id, material_id);

CREATE INDEX idx_material_transactions_inventory_date ON material_transactions(project_inventory_id, created_at DESC);

CREATE INDEX idx_daily_logs_project_date ON daily_logs(project_id, log_date DESC);

CREATE INDEX idx_task_photos_task_id ON task_photos(task_id);

CREATE INDEX idx_purchase_requests_project_id ON purchase_requests(project_id);
CREATE INDEX idx_attendance_records_daily_log_id ON attendance_records(daily_log_id);
CREATE INDEX idx_daily_work_entries_daily_log_id ON daily_work_entries(daily_log_id);

-- ============================================================
-- UPDATED_AT TRIGGER HELPER
-- ============================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_blocks_updated_at
  BEFORE UPDATE ON blocks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_milestones_updated_at
  BEFORE UPDATE ON milestones
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_checklist_tasks_updated_at
  BEFORE UPDATE ON checklist_tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_purchase_requests_updated_at
  BEFORE UPDATE ON purchase_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_daily_logs_updated_at
  BEFORE UPDATE ON daily_logs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- AUTO-PROGRESS FUNCTIONS + TRIGGERS
-- ============================================================

-- 1. Recalculate milestone progress when a task changes
CREATE OR REPLACE FUNCTION recalculate_milestone_progress()
RETURNS TRIGGER AS $$
DECLARE
  v_milestone_id UUID;
  v_total        INTEGER;
  v_completed    INTEGER;
  v_new_pct      NUMERIC(5, 2);
  v_new_status   milestone_status;
BEGIN
  v_milestone_id := COALESCE(NEW.milestone_id, OLD.milestone_id);

  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'completed')
  INTO v_total, v_completed
  FROM checklist_tasks
  WHERE milestone_id = v_milestone_id;

  IF v_total = 0 THEN
    v_new_pct := 0;
  ELSE
    v_new_pct := ROUND((v_completed::NUMERIC / v_total) * 100, 2);
  END IF;

  v_new_status := CASE
    WHEN v_new_pct = 0    THEN 'pending'::milestone_status
    WHEN v_new_pct = 100  THEN 'completed'::milestone_status
    ELSE                       'ongoing'::milestone_status
  END;

  UPDATE milestones
  SET
    progress_pct = v_new_pct,
    status       = v_new_status,
    actual_start = CASE
      WHEN v_new_status != 'pending' AND actual_start IS NULL THEN NOW()::DATE
      ELSE actual_start
    END,
    actual_end = CASE
      WHEN v_new_status = 'completed' THEN COALESCE(actual_end, NOW()::DATE)
      ELSE NULL
    END
  WHERE id = v_milestone_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER recalculate_milestone_on_task_change
  AFTER INSERT OR UPDATE OF status OR DELETE ON checklist_tasks
  FOR EACH ROW EXECUTE FUNCTION recalculate_milestone_progress();

-- 2. Recalculate block progress when a milestone changes
CREATE OR REPLACE FUNCTION recalculate_block_progress()
RETURNS TRIGGER AS $$
DECLARE
  v_block_id  UUID;
  v_total     INTEGER;
  v_sum_pct   NUMERIC;
  v_new_pct   NUMERIC(5, 2);
BEGIN
  v_block_id := COALESCE(NEW.block_id, OLD.block_id);

  SELECT COUNT(*), COALESCE(SUM(progress_pct), 0)
  INTO v_total, v_sum_pct
  FROM milestones
  WHERE block_id = v_block_id;

  IF v_total = 0 THEN
    v_new_pct := 0;
  ELSE
    v_new_pct := ROUND(v_sum_pct / v_total, 2);
  END IF;

  UPDATE blocks SET progress_pct = v_new_pct WHERE id = v_block_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER recalculate_block_on_milestone_change
  AFTER UPDATE OF progress_pct ON milestones
  FOR EACH ROW EXECUTE FUNCTION recalculate_block_progress();

-- 3. Recalculate project progress when a block changes
CREATE OR REPLACE FUNCTION recalculate_project_progress()
RETURNS TRIGGER AS $$
DECLARE
  v_project_id UUID;
  v_total      INTEGER;
  v_sum_pct    NUMERIC;
  v_new_pct    NUMERIC(5, 2);
BEGIN
  v_project_id := COALESCE(NEW.project_id, OLD.project_id);

  SELECT COUNT(*), COALESCE(SUM(progress_pct), 0)
  INTO v_total, v_sum_pct
  FROM blocks
  WHERE project_id = v_project_id;

  IF v_total = 0 THEN
    v_new_pct := 0;
  ELSE
    v_new_pct := ROUND(v_sum_pct / v_total, 2);
  END IF;

  UPDATE projects SET progress_pct = v_new_pct WHERE id = v_project_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER recalculate_project_on_block_change
  AFTER UPDATE OF progress_pct ON blocks
  FOR EACH ROW EXECUTE FUNCTION recalculate_project_progress();

-- Auto-insert project creator into project_members as owner
CREATE OR REPLACE FUNCTION auto_add_project_creator()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO project_members (id, project_id, user_id, role)
  VALUES (gen_random_uuid(), NEW.id, NEW.created_by, 'owner');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER add_creator_to_project_members
  AFTER INSERT ON projects
  FOR EACH ROW EXECUTE FUNCTION auto_add_project_creator();

-- ============================================================
-- SUPERVISOR COLUMN ENFORCEMENT (checklist_tasks)
-- ============================================================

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
    IF NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.sort_order IS DISTINCT FROM OLD.sort_order
       OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to
       OR NEW.milestone_id IS DISTINCT FROM OLD.milestone_id
    THEN
      RAISE EXCEPTION 'Supervisors can only update task status';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER enforce_supervisor_task_columns
  BEFORE UPDATE ON checklist_tasks
  FOR EACH ROW EXECUTE FUNCTION enforce_supervisor_task_update();

-- ============================================================
-- HELPER FUNCTION: get user role in a project
-- ============================================================

CREATE OR REPLACE FUNCTION get_user_role_in_project(p_project_id UUID)
RETURNS TEXT AS $$
  SELECT pm.role::TEXT
  FROM project_members pm
  WHERE pm.project_id = p_project_id
    AND pm.user_id = auth.uid()
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- ============================================================
-- HELPER: get the current user's global role (avoids RLS recursion)
-- ============================================================

CREATE OR REPLACE FUNCTION get_current_user_role()
RETURNS TEXT AS $$
  SELECT role::TEXT FROM profiles WHERE id = auth.uid()
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE profiles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects              ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_members       ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks                ENABLE ROW LEVEL SECURITY;
ALTER TABLE milestones            ENABLE ROW LEVEL SECURITY;
ALTER TABLE checklist_tasks       ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_photos           ENABLE ROW LEVEL SECURITY;
ALTER TABLE materials             ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_inventory     ENABLE ROW LEVEL SECURITY;
ALTER TABLE material_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_requests     ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_logs            ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records    ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_work_entries    ENABLE ROW LEVEL SECURITY;

-- -------------------------------------------------------
-- PROFILES policies
-- -------------------------------------------------------

CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role::TEXT = get_current_user_role());

CREATE POLICY "Owners and PMs can view all profiles"
  ON profiles FOR SELECT
  USING (
    get_current_user_role() IN ('owner', 'project_manager')
  );

-- -------------------------------------------------------
-- PROJECTS policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view their projects"
  ON projects FOR SELECT
  USING (
    created_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = projects.id
        AND pm.user_id = auth.uid()
    )
  );

CREATE POLICY "Owner/PM can insert projects"
  ON projects FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('owner', 'project_manager')
    )
  );

CREATE POLICY "Owner/PM can update their projects"
  ON projects FOR UPDATE
  USING (
    created_by = auth.uid()
    OR get_user_role_in_project(id) IN ('owner', 'project_manager')
  );

CREATE POLICY "Owner can delete projects"
  ON projects FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.role = 'owner'
    )
  );

-- -------------------------------------------------------
-- PROJECT_MEMBERS policies
-- -------------------------------------------------------

CREATE POLICY "Members can view their project membership"
  ON project_members FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = project_members.project_id
        AND pm.user_id = auth.uid()
        AND pm.role IN ('owner', 'project_manager')
    )
  );

CREATE POLICY "Owner/PM can manage project members"
  ON project_members FOR ALL
  USING (
    get_user_role_in_project(project_id) IN ('owner', 'project_manager')
  );

-- -------------------------------------------------------
-- BLOCKS policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view blocks"
  ON blocks FOR SELECT
  USING (
    get_user_role_in_project(project_id) IS NOT NULL
  );

CREATE POLICY "Owner/PM/Engineer can manage blocks"
  ON blocks FOR ALL
  USING (
    get_user_role_in_project(project_id) IN ('owner', 'project_manager', 'site_engineer')
  );

-- -------------------------------------------------------
-- MILESTONES policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view milestones"
  ON milestones FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM blocks b
      WHERE b.id = milestones.block_id
        AND get_user_role_in_project(b.project_id) IS NOT NULL
    )
  );

CREATE POLICY "Owner/PM/Engineer can manage milestones"
  ON milestones FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM blocks b
      WHERE b.id = milestones.block_id
        AND get_user_role_in_project(b.project_id) IN ('owner', 'project_manager', 'site_engineer')
    )
  );

-- -------------------------------------------------------
-- CHECKLIST_TASKS policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view tasks"
  ON checklist_tasks FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM milestones m
      JOIN blocks b ON b.id = m.block_id
      WHERE m.id = checklist_tasks.milestone_id
        AND get_user_role_in_project(b.project_id) IS NOT NULL
    )
  );

CREATE POLICY "Engineer/Incharge/PM/Owner can manage tasks"
  ON checklist_tasks FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM milestones m
      JOIN blocks b ON b.id = m.block_id
      WHERE m.id = checklist_tasks.milestone_id
        AND get_user_role_in_project(b.project_id) IN (
          'owner', 'project_manager', 'site_engineer', 'site_incharge'
        )
    )
  );

CREATE POLICY "Supervisor can update task status"
  ON checklist_tasks FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM milestones m
      JOIN blocks b ON b.id = m.block_id
      WHERE m.id = checklist_tasks.milestone_id
        AND get_user_role_in_project(b.project_id) = 'supervisor'
    )
  );

-- -------------------------------------------------------
-- TASK_PHOTOS policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view task photos"
  ON task_photos FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM checklist_tasks ct
      JOIN milestones m ON m.id = ct.milestone_id
      JOIN blocks b ON b.id = m.block_id
      WHERE ct.id = task_photos.task_id
        AND get_user_role_in_project(b.project_id) IS NOT NULL
    )
  );

CREATE POLICY "Authenticated members can upload task photos"
  ON task_photos FOR INSERT
  WITH CHECK (
    uploaded_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM checklist_tasks ct
      JOIN milestones m ON m.id = ct.milestone_id
      JOIN blocks b ON b.id = m.block_id
      WHERE ct.id = task_photos.task_id
        AND get_user_role_in_project(b.project_id) IS NOT NULL
    )
  );

-- -------------------------------------------------------
-- MATERIALS policies
-- -------------------------------------------------------

CREATE POLICY "Authenticated users can view materials"
  ON materials FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Owner/PM can manage materials"
  ON materials FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('owner', 'project_manager')
    )
  );

-- -------------------------------------------------------
-- PROJECT_INVENTORY policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view inventory"
  ON project_inventory FOR SELECT
  USING (
    get_user_role_in_project(project_id) IS NOT NULL
  );

CREATE POLICY "Owner/PM/Engineer/Incharge can manage inventory"
  ON project_inventory FOR ALL
  USING (
    get_user_role_in_project(project_id) IN (
      'owner', 'project_manager', 'site_engineer', 'site_incharge'
    )
  );

-- -------------------------------------------------------
-- MATERIAL_TRANSACTIONS policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view transactions"
  ON material_transactions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM project_inventory pi
      WHERE pi.id = material_transactions.project_inventory_id
        AND get_user_role_in_project(pi.project_id) IS NOT NULL
    )
  );

CREATE POLICY "Engineer/Incharge/PM/Owner can log transactions"
  ON material_transactions FOR INSERT
  WITH CHECK (
    logged_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM project_inventory pi
      WHERE pi.id = material_transactions.project_inventory_id
        AND get_user_role_in_project(pi.project_id) IN (
          'owner', 'project_manager', 'site_engineer', 'site_incharge'
        )
    )
  );

-- -------------------------------------------------------
-- PURCHASE_REQUESTS policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view purchase requests"
  ON purchase_requests FOR SELECT
  USING (
    get_user_role_in_project(project_id) IS NOT NULL
  );

CREATE POLICY "Members can create purchase requests"
  ON purchase_requests FOR INSERT
  WITH CHECK (
    requested_by = auth.uid()
    AND get_user_role_in_project(project_id) IS NOT NULL
  );

CREATE POLICY "Owner/PM can approve purchase requests"
  ON purchase_requests FOR UPDATE
  USING (
    get_user_role_in_project(project_id) IN ('owner', 'project_manager')
  );

-- -------------------------------------------------------
-- DAILY_LOGS policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view daily logs"
  ON daily_logs FOR SELECT
  USING (
    get_user_role_in_project(project_id) IS NOT NULL
  );

CREATE POLICY "Supervisors/Engineers can create daily logs"
  ON daily_logs FOR INSERT
  WITH CHECK (
    submitted_by = auth.uid()
    AND get_user_role_in_project(project_id) IN (
      'owner', 'project_manager', 'site_engineer', 'site_incharge', 'supervisor'
    )
  );

CREATE POLICY "Log owner or verifier/approver can update daily logs"
  ON daily_logs FOR UPDATE
  USING (
    submitted_by = auth.uid()
    OR get_user_role_in_project(project_id) IN (
      'owner', 'project_manager', 'site_incharge', 'site_engineer'
    )
  );

-- -------------------------------------------------------
-- ATTENDANCE_RECORDS policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view attendance"
  ON attendance_records FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = attendance_records.daily_log_id
        AND get_user_role_in_project(dl.project_id) IS NOT NULL
    )
  );

CREATE POLICY "Log submitters can manage attendance"
  ON attendance_records FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = attendance_records.daily_log_id
        AND (
          dl.submitted_by = auth.uid()
          OR get_user_role_in_project(dl.project_id) IN (
            'owner', 'project_manager', 'site_engineer', 'site_incharge'
          )
        )
    )
  );

-- -------------------------------------------------------
-- DAILY_WORK_ENTRIES policies
-- -------------------------------------------------------

CREATE POLICY "Project members can view work entries"
  ON daily_work_entries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = daily_work_entries.daily_log_id
        AND get_user_role_in_project(dl.project_id) IS NOT NULL
    )
  );

CREATE POLICY "Log submitters and engineers can manage work entries"
  ON daily_work_entries FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM daily_logs dl
      WHERE dl.id = daily_work_entries.daily_log_id
        AND (
          dl.submitted_by = auth.uid()
          OR get_user_role_in_project(dl.project_id) IN (
            'owner', 'project_manager', 'site_engineer', 'site_incharge'
          )
        )
    )
  );

-- ============================================================
-- STORAGE BUCKETS (run via Supabase Dashboard or service role)
-- ============================================================
-- Note: Storage bucket creation must be done via the Supabase
-- dashboard or using the admin API. The SQL below is for reference.
--
-- INSERT INTO storage.buckets (id, name, public) VALUES
--   ('project-photos', 'project-photos', true),
--   ('daily-log-photos', 'daily-log-photos', true),
--   ('documents', 'documents', false)
-- ON CONFLICT DO NOTHING;
