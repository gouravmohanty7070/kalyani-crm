-- Align delete rules across every foreign key.
--
-- Symptom that prompted this: deleting a project failed with
--   "violates foreign key constraint purchase_requests_project_id_fkey"
-- because several tables added after the initial schema reference their parent
-- with the default NO ACTION rule. Blocks and milestones had the same problem
-- via material_transactions and daily_work_entries.
--
-- The rule applied here:
--   * Rows that only exist as part of a parent  -> ON DELETE CASCADE
--   * Optional pointers (where a task happened, -> ON DELETE SET NULL
--     who approved it) on nullable columns
--   * NOT NULL attribution columns (submitted_by, logged_by, uploaded_by,
--     requested_by, created_by) keep NO ACTION on purpose: history should not
--     silently lose its author, and a person with recorded work should be
--     deactivated rather than deleted.
--
-- Every statement is idempotent so this can be re-run safely.

-- ============================================================
-- CASCADE: project-owned records
-- ============================================================

ALTER TABLE purchase_requests
  DROP CONSTRAINT IF EXISTS purchase_requests_project_id_fkey;
ALTER TABLE purchase_requests
  ADD CONSTRAINT purchase_requests_project_id_fkey
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;

ALTER TABLE daily_logs
  DROP CONSTRAINT IF EXISTS daily_logs_project_id_fkey;
ALTER TABLE daily_logs
  ADD CONSTRAINT daily_logs_project_id_fkey
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;

-- Transactions belong to the inventory line they moved.
ALTER TABLE material_transactions
  DROP CONSTRAINT IF EXISTS material_transactions_project_inventory_id_fkey;
ALTER TABLE material_transactions
  ADD CONSTRAINT material_transactions_project_inventory_id_fkey
  FOREIGN KEY (project_inventory_id) REFERENCES project_inventory(id) ON DELETE CASCADE;

-- ============================================================
-- SET NULL: optional location pointers
-- ============================================================

ALTER TABLE material_transactions
  DROP CONSTRAINT IF EXISTS material_transactions_block_id_fkey;
ALTER TABLE material_transactions
  ADD CONSTRAINT material_transactions_block_id_fkey
  FOREIGN KEY (block_id) REFERENCES blocks(id) ON DELETE SET NULL;

ALTER TABLE material_transactions
  DROP CONSTRAINT IF EXISTS material_transactions_milestone_id_fkey;
ALTER TABLE material_transactions
  ADD CONSTRAINT material_transactions_milestone_id_fkey
  FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE SET NULL;

ALTER TABLE daily_work_entries
  DROP CONSTRAINT IF EXISTS daily_work_entries_block_id_fkey;
ALTER TABLE daily_work_entries
  ADD CONSTRAINT daily_work_entries_block_id_fkey
  FOREIGN KEY (block_id) REFERENCES blocks(id) ON DELETE SET NULL;

ALTER TABLE daily_work_entries
  DROP CONSTRAINT IF EXISTS daily_work_entries_milestone_id_fkey;
ALTER TABLE daily_work_entries
  ADD CONSTRAINT daily_work_entries_milestone_id_fkey
  FOREIGN KEY (milestone_id) REFERENCES milestones(id) ON DELETE SET NULL;

-- ============================================================
-- SET NULL: optional people pointers
-- ============================================================

ALTER TABLE checklist_tasks
  DROP CONSTRAINT IF EXISTS checklist_tasks_assigned_to_fkey;
ALTER TABLE checklist_tasks
  ADD CONSTRAINT checklist_tasks_assigned_to_fkey
  FOREIGN KEY (assigned_to) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE checklist_tasks
  DROP CONSTRAINT IF EXISTS checklist_tasks_completed_by_fkey;
ALTER TABLE checklist_tasks
  ADD CONSTRAINT checklist_tasks_completed_by_fkey
  FOREIGN KEY (completed_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE checklist_tasks
  DROP CONSTRAINT IF EXISTS checklist_tasks_marked_by_fkey;
ALTER TABLE checklist_tasks
  ADD CONSTRAINT checklist_tasks_marked_by_fkey
  FOREIGN KEY (marked_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE checklist_tasks
  DROP CONSTRAINT IF EXISTS checklist_tasks_verified_by_fkey;
ALTER TABLE checklist_tasks
  ADD CONSTRAINT checklist_tasks_verified_by_fkey
  FOREIGN KEY (verified_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE daily_logs
  DROP CONSTRAINT IF EXISTS daily_logs_verified_by_fkey;
ALTER TABLE daily_logs
  ADD CONSTRAINT daily_logs_verified_by_fkey
  FOREIGN KEY (verified_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE daily_logs
  DROP CONSTRAINT IF EXISTS daily_logs_approved_by_fkey;
ALTER TABLE daily_logs
  ADD CONSTRAINT daily_logs_approved_by_fkey
  FOREIGN KEY (approved_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE purchase_requests
  DROP CONSTRAINT IF EXISTS purchase_requests_approved_by_fkey;
ALTER TABLE purchase_requests
  ADD CONSTRAINT purchase_requests_approved_by_fkey
  FOREIGN KEY (approved_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE daily_log_events
  DROP CONSTRAINT IF EXISTS daily_log_events_actor_id_fkey;
ALTER TABLE daily_log_events
  ADD CONSTRAINT daily_log_events_actor_id_fkey
  FOREIGN KEY (actor_id) REFERENCES profiles(id) ON DELETE SET NULL;

-- ============================================================
-- Indexes on foreign keys
--
-- Postgres does not index the child side of a foreign key automatically, so
-- every cascading delete and every report join was scanning these tables.
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_purchase_requests_material_id  ON purchase_requests(material_id);
CREATE INDEX IF NOT EXISTS idx_purchase_requests_requested_by ON purchase_requests(requested_by);
CREATE INDEX IF NOT EXISTS idx_purchase_requests_approved_by  ON purchase_requests(approved_by);

CREATE INDEX IF NOT EXISTS idx_daily_logs_submitted_by ON daily_logs(submitted_by);
CREATE INDEX IF NOT EXISTS idx_daily_logs_verified_by  ON daily_logs(verified_by);
CREATE INDEX IF NOT EXISTS idx_daily_logs_approved_by  ON daily_logs(approved_by);

CREATE INDEX IF NOT EXISTS idx_material_transactions_block_id     ON material_transactions(block_id);
CREATE INDEX IF NOT EXISTS idx_material_transactions_milestone_id ON material_transactions(milestone_id);
CREATE INDEX IF NOT EXISTS idx_material_transactions_logged_by    ON material_transactions(logged_by);

CREATE INDEX IF NOT EXISTS idx_daily_work_entries_block_id     ON daily_work_entries(block_id);
CREATE INDEX IF NOT EXISTS idx_daily_work_entries_milestone_id ON daily_work_entries(milestone_id);

CREATE INDEX IF NOT EXISTS idx_checklist_tasks_assigned_to ON checklist_tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_checklist_tasks_completed_by ON checklist_tasks(completed_by);
CREATE INDEX IF NOT EXISTS idx_checklist_tasks_marked_by    ON checklist_tasks(marked_by);
CREATE INDEX IF NOT EXISTS idx_checklist_tasks_verified_by  ON checklist_tasks(verified_by);

CREATE INDEX IF NOT EXISTS idx_project_inventory_material_id ON project_inventory(material_id);

CREATE INDEX IF NOT EXISTS idx_project_documents_project_id  ON project_documents(project_id);
CREATE INDEX IF NOT EXISTS idx_project_documents_uploaded_by ON project_documents(uploaded_by);

CREATE INDEX IF NOT EXISTS idx_daily_log_events_daily_log_id ON daily_log_events(daily_log_id);
CREATE INDEX IF NOT EXISTS idx_daily_log_events_actor_id     ON daily_log_events(actor_id);

CREATE INDEX IF NOT EXISTS idx_daily_log_photos_daily_log_id ON daily_log_photos(daily_log_id);
CREATE INDEX IF NOT EXISTS idx_daily_log_photos_uploaded_by  ON daily_log_photos(uploaded_by);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON push_subscriptions(user_id);
