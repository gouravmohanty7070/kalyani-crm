'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { useUser } from './use-user'
import type {
  AnalyticsAttendance,
  AnalyticsBlock,
  AnalyticsDailyLog,
  AnalyticsInventory,
  AnalyticsMilestone,
  AnalyticsProject,
  AnalyticsPurchaseRequest,
  AnalyticsTask,
  AnalyticsTransaction,
} from '@/lib/analytics'
import type { UserRole } from '@/types/roles'

export const ANALYTICS_KEY = 'analytics'

/** 'all' means every project the viewer belongs to. */
export type AnalyticsScope = 'all' | (string & {})

export interface AnalyticsMembership {
  projectId: string
  projectName: string
  role: UserRole
}

/**
 * The projects the signed-in user can report on, with the role they hold in
 * each. Drives both the project filter and whether a portfolio view is offered.
 */
export function useMyProjectRoles() {
  const { user } = useUser()
  const supabase = createClient()

  return useQuery({
    queryKey: [ANALYTICS_KEY, 'memberships', user?.id],
    queryFn: async (): Promise<AnalyticsMembership[]> => {
      const { data, error } = await supabase
        .from('project_members')
        .select('role, project_id, projects!inner(id, name)')
        .eq('user_id', user!.id)

      if (error) throw new Error(error.message)

      return (data ?? []).map((row) => {
        const project = row.projects as unknown as { id: string; name: string }
        return {
          projectId: row.project_id,
          projectName: project?.name ?? 'Untitled project',
          role: row.role as UserRole,
        }
      })
    },
    enabled: !!user?.id,
    staleTime: 60_000,
  })
}

export interface AnalyticsData {
  projects: AnalyticsProject[]
  blocks: AnalyticsBlock[]
  milestones: AnalyticsMilestone[]
  tasks: AnalyticsTask[]
  inventory: AnalyticsInventory[]
  transactions: AnalyticsTransaction[]
  requests: AnalyticsPurchaseRequest[]
  logs: AnalyticsDailyLog[]
  attendance: AnalyticsAttendance[]
  memberNames: Map<string, string>
}

type Embedded<T> = T | T[] | null

/** PostgREST returns an embedded row as an object or a single-item array. */
function one<T>(value: Embedded<T>): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

/**
 * Everything the Analytics page needs, for the given project ids.
 *
 * One hook rather than a dozen because the sections cross-reference each other
 * (tasks per block, attendance per log) and a single pass keeps the numbers
 * consistent while the user switches scope.
 */
export function useAnalyticsData(projectIds: string[]) {
  const supabase = createClient()
  const ids = [...projectIds].sort()

  return useQuery({
    queryKey: [ANALYTICS_KEY, 'data', ids],
    enabled: ids.length > 0,
    staleTime: 30_000,
    queryFn: async (): Promise<AnalyticsData> => {
      const [
        projectsRes,
        blocksRes,
        tasksRes,
        inventoryRes,
        transactionsRes,
        requestsRes,
        logsRes,
        attendanceRes,
        membersRes,
      ] = await Promise.all([
        supabase
          .from('projects')
          .select('id, name, status, budget, progress_pct, start_date, expected_end_date')
          .in('id', ids),

        supabase
          .from('blocks')
          .select(
            `id, name, project_id, progress_pct,
             milestones(id, name, block_id, status, progress_pct, planned_start, planned_end, actual_end)`,
          )
          .in('project_id', ids),

        supabase
          .from('checklist_tasks')
          .select(
            `id, status, completed_at, marked_at, verified_at, marked_by, verified_by,
             milestones!inner(id, block_id, blocks!inner(id, project_id))`,
          )
          .in('milestones.blocks.project_id', ids),

        supabase
          .from('project_inventory')
          .select(
            'id, project_id, available_qty, used_qty, materials!inner(name, unit, reorder_threshold)',
          )
          .in('project_id', ids),

        supabase
          .from('material_transactions')
          .select(
            `id, type, quantity, created_at,
             blocks(name), milestones(name),
             project_inventory!inner(project_id, materials!inner(name, unit))`,
          )
          .in('project_inventory.project_id', ids)
          .order('created_at', { ascending: false }),

        supabase
          .from('purchase_requests')
          .select(
            'id, project_id, status, urgency, quantity, created_at, materials!inner(name, unit)',
          )
          .in('project_id', ids),

        supabase
          .from('daily_logs')
          .select('id, project_id, log_date, status, submitted_by')
          .in('project_id', ids),

        supabase
          .from('attendance_records')
          .select('worker_type, count, daily_logs!inner(project_id, log_date)')
          .in('daily_logs.project_id', ids),

        supabase
          .from('project_members')
          .select('user_id, profiles(id, full_name)')
          .in('project_id', ids),
      ])

      const firstError =
        projectsRes.error ??
        blocksRes.error ??
        tasksRes.error ??
        inventoryRes.error ??
        transactionsRes.error ??
        requestsRes.error ??
        logsRes.error ??
        attendanceRes.error ??
        membersRes.error
      if (firstError) throw new Error(firstError.message)

      const projects = (projectsRes.data ?? []) as AnalyticsProject[]

      const blocks: AnalyticsBlock[] = []
      const milestones: AnalyticsMilestone[] = []
      for (const raw of blocksRes.data ?? []) {
        const b = raw as unknown as AnalyticsBlock & { milestones: AnalyticsMilestone[] }
        blocks.push({
          id: b.id,
          name: b.name,
          project_id: b.project_id,
          progress_pct: Number(b.progress_pct ?? 0),
        })
        for (const m of b.milestones ?? []) milestones.push(m)
      }

      const tasks: AnalyticsTask[] = (tasksRes.data ?? []).map((raw) => {
        const t = raw as unknown as AnalyticsTask & {
          milestones: Embedded<{
            id: string
            block_id: string
            blocks: Embedded<{ id: string; project_id: string }>
          }>
        }
        const milestone = one(t.milestones)
        const block = milestone ? one(milestone.blocks) : null
        return {
          id: t.id,
          status: t.status,
          completed_at: t.completed_at,
          marked_at: t.marked_at,
          verified_at: t.verified_at,
          marked_by: t.marked_by,
          verified_by: t.verified_by,
          block_id: milestone?.block_id ?? '',
          project_id: block?.project_id ?? '',
        }
      })

      const inventory: AnalyticsInventory[] = (inventoryRes.data ?? []).map((raw) => {
        const i = raw as unknown as AnalyticsInventory & {
          materials: Embedded<{ name: string; unit: string; reorder_threshold: number | null }>
        }
        const material = one(i.materials)
        return {
          id: i.id,
          project_id: i.project_id,
          available_qty: Number(i.available_qty ?? 0),
          used_qty: Number(i.used_qty ?? 0),
          material_name: material?.name ?? 'Unknown material',
          unit: material?.unit ?? '',
          reorder_threshold:
            material?.reorder_threshold == null ? null : Number(material.reorder_threshold),
        }
      })

      const transactions: AnalyticsTransaction[] = (transactionsRes.data ?? []).map((raw) => {
        const t = raw as unknown as {
          id: string
          type: string
          quantity: number
          created_at: string
          blocks: Embedded<{ name: string }>
          milestones: Embedded<{ name: string }>
          project_inventory: Embedded<{
            project_id: string
            materials: Embedded<{ name: string; unit: string }>
          }>
        }
        const inv = one(t.project_inventory)
        const material = inv ? one(inv.materials) : null
        return {
          id: t.id,
          project_id: inv?.project_id ?? '',
          type: t.type,
          quantity: Number(t.quantity ?? 0),
          created_at: t.created_at,
          material_name: material?.name ?? 'Unknown material',
          unit: material?.unit ?? '',
          block_name: one(t.blocks)?.name ?? null,
          milestone_name: one(t.milestones)?.name ?? null,
        }
      })

      const requests: AnalyticsPurchaseRequest[] = (requestsRes.data ?? []).map((raw) => {
        const r = raw as unknown as AnalyticsPurchaseRequest & {
          materials: Embedded<{ name: string; unit: string }>
        }
        const material = one(r.materials)
        return {
          id: r.id,
          project_id: r.project_id,
          status: r.status,
          urgency: r.urgency,
          quantity: Number(r.quantity ?? 0),
          created_at: r.created_at,
          material_name: material?.name ?? 'Unknown material',
          unit: material?.unit ?? '',
        }
      })

      const attendance: AnalyticsAttendance[] = (attendanceRes.data ?? []).map((raw) => {
        const a = raw as unknown as {
          worker_type: string
          count: number
          daily_logs: Embedded<{ project_id: string; log_date: string }>
        }
        const log = one(a.daily_logs)
        return {
          worker_type: a.worker_type,
          count: Number(a.count ?? 0),
          log_date: log?.log_date ?? '',
          project_id: log?.project_id ?? '',
        }
      })

      const memberNames = new Map<string, string>()
      for (const raw of membersRes.data ?? []) {
        const profile = one(
          (raw as unknown as { profiles: Embedded<{ id: string; full_name: string | null }> })
            .profiles,
        )
        if (profile?.id) memberNames.set(profile.id, profile.full_name ?? 'Unknown user')
      }

      return {
        projects,
        blocks,
        milestones,
        tasks,
        inventory,
        transactions,
        requests,
        logs: (logsRes.data ?? []) as AnalyticsDailyLog[],
        attendance,
        memberNames,
      }
    },
  })
}
