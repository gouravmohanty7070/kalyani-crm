'use client'

import { useState, useMemo } from 'react'
import { format } from 'date-fns'
import { ClipboardList, ChevronRight } from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Input, Select } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { CardSkeleton } from '@/components/ui/Skeleton'
import { DailyLogForm } from '@/components/daily-log/DailyLogForm'
import { DailyLogView } from '@/components/daily-log/DailyLogView'
import { useProjects } from '@/hooks/use-projects'
import { useDailyLog, useDailyLogHistory } from '@/hooks/use-daily-logs'
import { useUser } from '@/hooks/use-user'
import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { formatDate } from '@/lib/utils'

const STATUS_VARIANT_MAP: Record<string, 'default' | 'pending' | 'ongoing' | 'completed'> = {
  draft: 'default',
  submitted: 'pending',
  verified: 'ongoing',
  approved: 'completed',
}

export default function DailyLogPage() {
  const { user, role, isLoading: userLoading } = useUser()
  const { data: projects, isLoading: projectsLoading } = useProjects()

  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'))

  // Fetch log for selected project+date
  const { data: log, isLoading: logLoading } = useDailyLog(selectedProjectId, selectedDate)

  // Fetch recent log history for selected project
  const { data: history } = useDailyLogHistory(selectedProjectId)

  // Fetch blocks+milestones for the selected project (needed by the form)
  const supabase = createClient()
  const { data: blocks } = useQuery({
    queryKey: ['project-blocks-for-log', selectedProjectId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('blocks')
        .select('id, name, milestones(id, name)')
        .eq('project_id', selectedProjectId)
        .order('sort_order')

      if (error) throw new Error(error.message)
      return (data ?? []) as { id: string; name: string; milestones: { id: string; name: string }[] }[]
    },
    enabled: !!selectedProjectId,
  })

  // Determine user's role in the selected project
  const userProjectRole = useMemo(() => {
    if (!user || !selectedProjectId || !projects) return null
    const project = projects.find((p) => p.id === selectedProjectId) as any
    if (!project?.project_members) return role
    const membership = project.project_members.find?.(
      (m: any) => m.user_id === user.id,
    )
    return membership?.role ?? role
  }, [user, selectedProjectId, projects, role])

  const isLoading = userLoading || projectsLoading

  if (isLoading) {
    return (
      <>
        <Topbar title="Daily Log" />
        <div className="px-4 py-6 lg:px-6">
          <div className="space-y-4">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        </div>
      </>
    )
  }

  const projectOptions = (projects ?? []).map((p) => ({ value: p.id, label: p.name }))

  // Determine what to show based on role and log state
  const isSupervisor = userProjectRole === 'supervisor'
  const canSubmit = isSupervisor || userProjectRole === 'site_engineer'
  const showForm = canSubmit && (!log || log.status === 'draft')
  const showView = log && log.status !== 'draft'

  return (
    <>
      <Topbar title="Daily Log" />
      <div className="mx-auto max-w-3xl px-4 py-6 lg:px-6">
        {/* Project + Date selectors */}
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Project"
            options={[{ value: '', label: '— Select project —' }, ...projectOptions]}
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          />
          <Input
            label="Date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>

        {!selectedProjectId ? (
          <EmptyState
            icon={<ClipboardList className="h-7 w-7" />}
            title="Select a project"
            description="Choose a project above to view or submit a daily log."
          />
        ) : logLoading ? (
          <div className="space-y-4">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : showView ? (
          <DailyLogView log={log!} userRole={userProjectRole} projectId={selectedProjectId} />
        ) : showForm ? (
          <DailyLogForm
            projectId={selectedProjectId}
            date={selectedDate}
            blocks={blocks ?? []}
            draft={
              log?.status === 'draft'
                ? {
                    weather: log.weather ?? '',
                    summary: log.summary ?? '',
                    attendance: log.attendance_records.map((a) => ({
                      worker_type: a.worker_type,
                      count: a.count,
                      notes: a.notes ?? '',
                    })),
                    work_entries: log.daily_work_entries.map((w) => ({
                      block_id: w.block_id,
                      milestone_id: w.milestone_id,
                      description: w.description,
                    })),
                  }
                : undefined
            }
          />
        ) : (
          <Card padding="md">
            <p className="text-sm text-stone-500">
              No daily log for this date. Only supervisors and engineers can submit logs.
            </p>
          </Card>
        )}

        {/* Recent history */}
        {selectedProjectId && history && history.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-3 text-sm font-semibold text-stone-700">Recent Logs</h3>
            <div className="space-y-2">
              {history.map((h) => {
                const variant = STATUS_VARIANT_MAP[h.status] ?? 'default'
                return (
                  <button
                    key={h.id}
                    onClick={() => setSelectedDate(h.log_date)}
                    className="flex w-full items-center justify-between rounded-lg border border-stone-100 bg-white p-3 text-left transition-colors hover:bg-stone-50"
                  >
                    <div>
                      <p className="text-sm font-medium text-stone-900">
                        {formatDate(h.log_date, 'EEE, dd MMM yyyy')}
                      </p>
                      {h.summary && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-stone-400">{h.summary}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={variant} className="capitalize">
                        {h.status}
                      </Badge>
                      <ChevronRight className="h-4 w-4 text-stone-300" />
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </>
  )
}
