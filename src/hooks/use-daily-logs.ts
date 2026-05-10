'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'

export const DAILY_LOGS_KEY = 'daily-logs'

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
  status: 'draft' | 'submitted' | 'verified' | 'approved'
  created_at: string
  updated_at: string
  attendance_records: AttendanceRow[]
  daily_work_entries: WorkEntryRow[]
}

export function useDailyLog(projectId: string, date: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [DAILY_LOGS_KEY, projectId, date],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('daily_logs')
        .select('*, attendance_records(*), daily_work_entries(*)')
        .eq('project_id', projectId)
        .eq('log_date', date)
        .maybeSingle()

      if (error) throw new Error(error.message)
      return data as DailyLogRow | null
    },
    enabled: !!projectId && !!date,
  })
}

export function useDailyLogHistory(projectId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [DAILY_LOGS_KEY, 'history', projectId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('daily_logs')
        .select('id, log_date, status, weather, summary, submitted_by, created_at')
        .eq('project_id', projectId)
        .order('log_date', { ascending: false })
        .limit(30)

      if (error) throw new Error(error.message)
      return (data ?? []) as Pick<
        DailyLogRow,
        'id' | 'log_date' | 'status' | 'weather' | 'summary' | 'submitted_by' | 'created_at'
      >[]
    },
    enabled: !!projectId,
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

export function useSubmitDailyLog() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: SubmitDailyLogInput) => {
      const res = await fetch('/api/daily-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }

      return res.json()
    },
    onSuccess: (_data, variables) => {
      const label = variables.status === 'draft' ? 'Draft saved' : 'Daily log submitted'
      toast.success(label)
      queryClient.invalidateQueries({ queryKey: [DAILY_LOGS_KEY, variables.project_id] })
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
      status: 'draft' | 'submitted' | 'verified' | 'approved'
      projectId: string
    }) => {
      const res = await fetch('/api/daily-log', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ log_id: input.logId, status: input.status }),
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }

      return res.json()
    },
    onSuccess: (_data, variables) => {
      const labels: Record<string, string> = {
        verified: 'Log verified',
        approved: 'Log approved',
        draft: 'Log sent back for revision',
      }
      toast.success(labels[variables.status] ?? 'Status updated')
      queryClient.invalidateQueries({ queryKey: [DAILY_LOGS_KEY, variables.projectId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to update status')
    },
  })
}
