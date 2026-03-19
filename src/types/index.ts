import type { Tables, Enums } from './database'
import type { UserRole } from './roles'

// ── Re-exports ─────────────────────────────────────────────
export type { UserRole }
export type { Tables, InsertTables, UpdateTables, Enums } from './database'

// ── Domain types with relations ────────────────────────────

export type Profile = Tables<'profiles'>

export type Project = Tables<'projects'>

export type ProjectWithProgress = Project & {
  blocks?: BlockWithProgress[]
  member_count?: number
}

export type Block = Tables<'blocks'>

export type BlockWithProgress = Block & {
  milestones?: MilestoneWithProgress[]
}

export type Milestone = Tables<'milestones'>

export type MilestoneWithProgress = Milestone & {
  tasks?: ChecklistTask[]
}

export type ChecklistTask = Tables<'checklist_tasks'>

export type TaskPhoto = Tables<'task_photos'>

export type Material = Tables<'materials'>

export type ProjectInventory = Tables<'project_inventory'> & {
  material?: Material
}

export type MaterialTransaction = Tables<'material_transactions'> & {
  logged_by_profile?: Profile
  material?: Material
}

export type PurchaseRequest = Tables<'purchase_requests'> & {
  material?: Material
  requested_by_profile?: Profile
}

export type DailyLog = Tables<'daily_logs'> & {
  submitted_by_profile?: Profile
  attendance?: AttendanceRecord[]
  work_entries?: DailyWorkEntry[]
}

export type AttendanceRecord = Tables<'attendance_records'>

export type DailyWorkEntry = Tables<'daily_work_entries'>

export type ProjectMember = Tables<'project_members'> & {
  profile?: Profile
}

// ── Utility types ──────────────────────────────────────────

export type ProjectStatus = Enums<'project_status'>
export type MilestoneStatus = Enums<'milestone_status'>
export type TaskStatus = Enums<'task_status'>
export type TransactionType = Enums<'transaction_type'>
export type PurchaseUrgency = Enums<'purchase_urgency'>
export type PurchaseStatus = Enums<'purchase_status'>
export type DailyLogStatus = Enums<'daily_log_status'>

// ── API response shape ─────────────────────────────────────

export interface ApiResponse<T> {
  data: T | null
  error: string | null
}

export interface PaginatedResponse<T> {
  data: T[]
  count: number
  page: number
  pageSize: number
}

// ── UI-only types ──────────────────────────────────────────

export interface NavItem {
  label: string
  href: string
  icon: string
  roles?: UserRole[]
}

export interface BreadcrumbItem {
  label: string
  href?: string
}

export interface SelectOption<T extends string = string> {
  value: T
  label: string
}
