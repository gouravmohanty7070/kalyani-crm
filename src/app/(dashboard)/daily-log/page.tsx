'use client'

import { Suspense, useEffect, useState, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { ClipboardList, ChevronRight, CalendarX2 } from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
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
import { dateFromParam, formatDate, todayAtSite } from '@/lib/utils'

const STATUS_VARIANT_MAP: Record<string, 'default' | 'pending' | 'ongoing' | 'completed'> = {
  draft: 'default',
  submitted: 'pending',
  verified: 'ongoing',
  approved: 'completed',
}

function DailyLogPageContent() {
  const { user, role, isLoading: userLoading } = useUser()
  const { data: projects, isLoading: projectsLoading } = useProjects()

  // A daily log can never be dated in the future — the database enforces this
  // too, in the site's timezone rather than the browser's.
  const today = todayAtSite()

  // Daily log notifications link here with the project and date they refer to.
  const searchParams = useSearchParams()
  const projectParam = searchParams.get('project_id')
  const dateParam = searchParams.get('date')

  const [selectedProjectId, setSelectedProjectId] = useState(projectParam ?? '')
  const [selectedDate, setSelectedDate] = useState(() => dateFromParam(dateParam, today))

  // The panel can navigate here while the page is already mounted, so follow
  // the URL whenever it changes instead of only on first render.
  useEffect(() => {
    if (projectParam) setSelectedProjectId(projectParam)
    if (dateParam) setSelectedDate(dateFromParam(dateParam, today))
  }, [projectParam, dateParam, today])

  const isFutureDate = selectedDate > today

  const { data: log, isLoading: logLoading } = useDailyLog(selectedProjectId, selectedDate)
  const { data: history } = useDailyLogHistory(selectedProjectId)

  const supabase = createClient()
  const { data: blocks } = useQuery({
    queryKey: ['project-blocks-for-log', selectedProjectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('blocks')
        .select('id, name, milestones(id, name)')
        .eq('project_id', selectedProjectId)
        .order('sort_order')

      if (error) throw new Error(error.message)
      return (data ?? []) as { id: string; name: string; milestones: { id: string; name: string }[] }[]
    },
    enabled: !!selectedProjectId,
  })

  const userProjectRole = useMemo(() => {
    if (!user || !selectedProjectId || !projects) return null
    const project = projects.find((p) => p.id === selectedProjectId)
    if (!project?.project_members) return role
    const membership = (project.project_members as { user_id?: string; role?: string }[]).find(
      (m) => m.user_id === user.id,
    )
    return membership?.role ?? role
  }, [user, selectedProjectId, projects, role])

  const isLoading = userLoading || projectsLoading

  if (isLoading) return <DailyLogPageSkeleton />

  const projectOptions = (projects ?? []).map((p) => ({ value: p.id, label: p.name }))

  const isSupervisor = userProjectRole === 'supervisor'
  const canSubmit = isSupervisor || userProjectRole === 'site_engineer'
  // Only your own draft can be edited — someone else's draft must not be
  // pre-loaded into the form, and photos must never attach to their log.
  const ownDraft = log && log.status === 'draft' && log.submitted_by === user?.id ? log : undefined
  const showForm = !isFutureDate && canSubmit && (!log || log.status === 'draft')
  const showView = !isFutureDate && log && log.status !== 'draft'

  return (
    <>
      <Topbar title="Daily Log" />
      <div className="mx-auto max-w-3xl px-4 py-6 lg:px-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-[1.75rem] font-headline font-semibold text-on-surface">Daily Site Log</h1>
          <p className="mt-1 text-sm text-muted">Record attendance, weather, and work progress for the day.</p>
        </div>

        {/* Project + Date selectors */}
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Project"
            options={[{ value: '', label: '— Select project —' }, ...projectOptions]}
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          />
          <Input
            label="Date"
            type="date"
            max={today}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            error={isFutureDate ? 'Future dates are not allowed' : undefined}
          />
        </div>

        {!selectedProjectId ? (
          <EmptyState
            icon={<ClipboardList className="h-7 w-7" />}
            title="Select a project"
            description="Choose a project above to view or submit a daily log."
          />
        ) : isFutureDate ? (
          <div className="flex items-start gap-3 rounded-xl bg-surface-container p-5 inner-glow">
            <CalendarX2 className="mt-0.5 h-5 w-5 shrink-0 text-status-delayed" />
            <div>
              <p className="text-sm font-medium text-on-surface">
                This date is in the future
              </p>
              <p className="mt-1 text-sm text-muted">
                A daily log records work that has already happened, so it can only be dated{' '}
                {formatDate(today, 'dd MMM yyyy')} or earlier. Pick an earlier date to continue.
              </p>
            </div>
          </div>
        ) : logLoading ? (
          <div className="space-y-4">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : showView ? (
          <DailyLogView log={log!} userRole={userProjectRole} projectId={selectedProjectId} />
        ) : showForm ? (
          <DailyLogForm
            // Remount on project/date change so no state (including the draft
            // id photos attach to) leaks between logs.
            key={`${selectedProjectId}-${selectedDate}`}
            projectId={selectedProjectId}
            date={selectedDate}
            blocks={blocks ?? []}
            draftId={ownDraft?.id ?? null}
            draft={
              ownDraft
                ? {
                    weather: ownDraft.weather ?? '',
                    summary: ownDraft.summary ?? '',
                    attendance: ownDraft.attendance_records.map((a) => ({
                      worker_type: a.worker_type,
                      count: a.count,
                      notes: a.notes ?? '',
                    })),
                    work_entries: ownDraft.daily_work_entries.map((w) => ({
                      block_id: w.block_id,
                      milestone_id: w.milestone_id,
                      description: w.description,
                    })),
                  }
                : undefined
            }
          />
        ) : (
          <div className="rounded-xl bg-surface-container p-5 text-center inner-glow">
            <p className="text-sm text-muted">
              No daily log for this date. Only supervisors and engineers can submit logs.
            </p>
          </div>
        )}

        {/* Recent history */}
        {selectedProjectId && history && history.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-3 text-label text-muted">Recent Logs</h3>
            <div className="space-y-2">
              {history.map((h) => {
                const variant = STATUS_VARIANT_MAP[h.status] ?? 'default'
                return (
                  <button
                    key={h.id}
                    onClick={() => setSelectedDate(h.log_date)}
                    className="flex min-h-[3.25rem] w-full items-center justify-between gap-3 rounded-xl bg-surface-container p-3.5 text-left inner-glow transition-colors hover:bg-surface-container-high"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-on-surface">
                        {formatDate(h.log_date, 'EEE, dd MMM yyyy')}
                      </p>
                      {h.submitted_at && (
                        <p className="mt-0.5 text-xs text-muted">
                          Submitted {formatDate(h.submitted_at, 'dd MMM yyyy')} at{' '}
                          {formatDate(h.submitted_at, 'h:mm a')}
                        </p>
                      )}
                      {h.summary && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted">{h.summary}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant={variant} className="capitalize">
                        {h.status}
                      </Badge>
                      <ChevronRight className="h-4 w-4 text-muted" />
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

function DailyLogPageSkeleton() {
  return (
    <>
      <Topbar title="Daily Log" />
      <div className="px-4 py-6 lg:px-8">
        <div className="space-y-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    </>
  )
}

export default function DailyLogPage() {
  return (
    <Suspense fallback={<DailyLogPageSkeleton />}>
      <DailyLogPageContent />
    </Suspense>
  )
}
