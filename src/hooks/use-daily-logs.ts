'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'

export const DAILY_LOGS_KEY = 'daily-logs'

export type DailyLogStatus = 'draft' | 'submitted' | 'verified' | 'approved'

export interface AttendanceRow {
  id: string
  daily_log_id: string
  worker_type: string
  count: number
  notes: string | null
}

export interface WorkEntryRow {
  id: string
  daily_log_id: string
  block_id: string | null
  milestone_id: string | null
  description: string
  photo_paths: string[]
  created_at: string
  blocks: { name: string } | null
  milestones: { name: string } | null
}

export interface DailyLogPhotoRow {
  id: string
  daily_log_id: string
  storage_path: string
  caption: string | null
  uploaded_by: string
  created_at: string
}

export interface DailyLogEventRow {
  id: string
  daily_log_id: string
  from_status: DailyLogStatus | null
  to_status: DailyLogStatus
  actor_id: string | null
  note: string | null
  created_at: string
}

export interface DailyLogRow {
  id: string
  project_id: string
  log_date: string
  weather: string | null
  summary: string | null
  submitted_by: string
  verified_by: string | null
  approved_by: string | null
  status: DailyLogStatus
  created_at: string
  updated_at: string
  submitted_at: string | null
  verified_at: string | null
  approved_at: string | null
  attendance_records: AttendanceRow[]
  daily_work_entries: WorkEntryRow[]
  daily_log_photos: DailyLogPhotoRow[]
}

const DAILY_LOG_SELECT =
  '*, attendance_records(*), daily_work_entries(*, blocks(name), milestones(name)), daily_log_photos(*)'

export function useDailyLog(projectId: string, date: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [DAILY_LOGS_KEY, projectId, date],
    queryFn: async () => {
      // UNIQUE(project_id, log_date, submitted_by) means two people can log the
      // same day, so this must not assume a single row exists.
      const { data, error } = await supabase
        .from('daily_logs')
        .select(DAILY_LOG_SELECT)
        .eq('project_id', projectId)
        .eq('log_date', date)
        .order('created_at', { ascending: false })
        .limit(1)

      if (error) throw new Error(error.message)

      const row = (data ?? [])[0]
      if (!row) return null

      const log = row as unknown as DailyLogRow

      return {
        ...log,
        daily_work_entries: [...log.daily_work_entries].sort((a, b) =>
          a.created_at.localeCompare(b.created_at),
        ),
        daily_log_photos: [...log.daily_log_photos].sort((a, b) =>
          a.created_at.localeCompare(b.created_at),
        ),
      } satisfies DailyLogRow
    },
    enabled: !!projectId && !!date,
  })
}

export function useDailyLogHistory(projectId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [DAILY_LOGS_KEY, 'history', projectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('daily_logs')
        .select('id, log_date, status, weather, summary, submitted_by, submitted_at, created_at')
        .eq('project_id', projectId)
        .order('log_date', { ascending: false })
        .limit(30)

      if (error) throw new Error(error.message)
      return (data ?? []) as Pick<
        DailyLogRow,
        | 'id'
        | 'log_date'
        | 'status'
        | 'weather'
        | 'summary'
        | 'submitted_by'
        | 'submitted_at'
        | 'created_at'
      >[]
    },
    enabled: !!projectId,
  })
}

/** Append-only workflow history, oldest first. */
export function useDailyLogEvents(logId: string | null | undefined) {
  const supabase = createClient()

  return useQuery({
    queryKey: [DAILY_LOGS_KEY, 'events', logId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('daily_log_events')
        .select('*')
        .eq('daily_log_id', logId as string)
        .order('created_at', { ascending: true })

      if (error) throw new Error(error.message)
      return (data ?? []) as DailyLogEventRow[]
    },
    enabled: !!logId,
  })
}

/**
 * Maps every user id involved in a log (submitter, verifier, approver, workflow
 * actors, photo uploaders) to a full name.
 *
 * This cannot be a PostgREST embed: the `profiles` SELECT policy only exposes
 * your own row unless you are an owner or project manager, so a client-side
 * join silently yields nulls for supervisors and engineers. The API route
 * resolves the names server-side after confirming project membership.
 */
export function useDailyLogPeople(logId: string | null | undefined) {
  return useQuery({
    queryKey: [DAILY_LOGS_KEY, 'people', logId],
    queryFn: async () => {
      const res = await fetch(`/api/daily-log?log_id=${encodeURIComponent(logId as string)}`, {
        cache: 'no-store',
      })

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }

      const body = (await res.json()) as { names: Record<string, string> }
      return body.names
    },
    enabled: !!logId,
  })
}

export interface SubmitDailyLogInput {
  project_id: string
  log_date: string
  weather: string
  summary: string
  status: 'draft' | 'submitted'
  attendance: { worker_type: string; count: number; notes?: string }[]
  work_entries: {
    block_id: string | null
    milestone_id: string | null
    description: string
  }[]
}

export interface SubmitDailyLogResult {
  id: string
  status: 'draft' | 'submitted'
}

export function useSubmitDailyLog() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: SubmitDailyLogInput): Promise<SubmitDailyLogResult> => {
      const res = await fetch('/api/daily-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }

      return (await res.json()) as SubmitDailyLogResult
    },
    onSuccess: (_data, variables) => {
      const label = variables.status === 'draft' ? 'Draft saved' : 'Daily log submitted'
      toast.success(label)
      queryClient.invalidateQueries({ queryKey: [DAILY_LOGS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to submit daily log')
    },
  })
}

export function useUpdateLogStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: {
      logId: string
      status: DailyLogStatus
      projectId: string
    }) => {
      const res = await fetch('/api/daily-log', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ log_id: input.logId, status: input.status }),
      })

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }

      return (await res.json()) as { id: string; status: DailyLogStatus }
    },
    onSuccess: (_data, variables) => {
      const labels: Record<string, string> = {
        verified: 'Log verified',
        approved: 'Log approved',
        draft: 'Log sent back for revision',
      }
      toast.success(labels[variables.status] ?? 'Status updated')
      queryClient.invalidateQueries({ queryKey: [DAILY_LOGS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to update status')
    },
  })
}
