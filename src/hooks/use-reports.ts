'use client'

import { useQuery } from '@tanstack/react-query'

export const REPORTS_KEY = 'reports'

export interface ReportData {
  project: {
    name: string
    progress_pct: number
    status: string
    budget: number | null
  }
  blocks: { total: number; completed: number; in_progress: number; pending: number }
  milestones: { total: number; completed: number; ongoing: number; pending: number }
  tasks: { total: number; completed: number; ongoing: number; pending: number }
  daily_productivity: { date: string; completed: number }[]
  labour: { worker_type: string; total_count: number }[]
  stock_status: { sufficient: number; low: number; critical: number }
  pending_approvals: { purchase_requests: number; daily_logs: number }
}

export function useReportData(projectId: string) {
  return useQuery({
    queryKey: [REPORTS_KEY, projectId],
    queryFn: async () => {
      const res = await fetch(`/api/reports?project_id=${projectId}`)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }
      return res.json() as Promise<ReportData>
    },
    enabled: !!projectId,
  })
}
