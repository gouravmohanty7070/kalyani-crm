'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { BarChart3, Download, RefreshCw } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import { KpiStrip } from './KpiStrip'

// The charting library is heavy for a mobile PWA, so the headline numbers
// render immediately and each chart section streams in behind them.
const sectionFallback = () => <Skeleton className="h-64 rounded-xl" />

const MaterialsSection = dynamic(
  () => import('./MaterialsSection').then((m) => m.MaterialsSection),
  { ssr: false, loading: sectionFallback },
)
const ProgressSection = dynamic(() => import('./ProgressSection').then((m) => m.ProgressSection), {
  ssr: false,
  loading: sectionFallback,
})
const ManpowerSection = dynamic(() => import('./ManpowerSection').then((m) => m.ManpowerSection), {
  ssr: false,
  loading: sectionFallback,
})
const WorkflowSection = dynamic(() => import('./WorkflowSection').then((m) => m.WorkflowSection), {
  ssr: false,
  loading: sectionFallback,
})
import { useAnalyticsData, useMyProjectRoles, type AnalyticsScope } from '@/hooks/use-analytics'
import { canViewPortfolioAnalytics } from '@/utils/permissions'
import { computeKpis } from '@/lib/analytics'
import { downloadCsv } from '@/lib/csv'
import { todayAtSite } from '@/lib/utils'

export function AnalyticsClient() {
  const { data: memberships, isLoading: loadingRoles } = useMyProjectRoles()
  const [scope, setScope] = useState<AnalyticsScope | null>(null)

  const canSeePortfolio = canViewPortfolioAnalytics((memberships ?? []).map((m) => m.role))

  // Leadership defaults to the portfolio; site staff land on their own site.
  const effectiveScope: AnalyticsScope =
    scope ?? (canSeePortfolio ? 'all' : (memberships?.[0]?.projectId ?? 'all'))

  const projectIds = useMemo(() => {
    const all = (memberships ?? []).map((m) => m.projectId)
    return effectiveScope === 'all' ? all : all.filter((id) => id === effectiveScope)
  }, [memberships, effectiveScope])

  const { data, isLoading, isFetching, refetch } = useAnalyticsData(projectIds)
  const today = todayAtSite()

  const projectNameById = useMemo(
    () => new Map((memberships ?? []).map((m) => [m.projectId, m.projectName])),
    [memberships],
  )

  if (loadingRoles || (isLoading && projectIds.length > 0)) {
    return <AnalyticsSkeleton />
  }

  if ((memberships ?? []).length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-7 w-7" />}
        title="No projects to report on"
        description="Once you are added to a project, its progress, materials and manpower figures appear here."
      />
    )
  }

  if (!data) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-7 w-7" />}
        title="Could not load analytics"
        description="Check your connection and try again."
      />
    )
  }

  const showProjectName = effectiveScope === 'all' && projectIds.length > 1
  const kpis = computeKpis({
    projects: data.projects,
    tasks: data.tasks,
    inventory: data.inventory,
    requests: data.requests,
    attendance: data.attendance,
    logs: data.logs,
    today,
  })

  function exportEverything() {
    downloadCsv(
      `kalyani-analytics-${today}`,
      data!.projects.map((p) => {
        const projectTasks = data!.tasks.filter((t) => t.project_id === p.id)
        const logs = data!.logs.filter((l) => l.project_id === p.id)
        return {
          project: p.name,
          status: p.status,
          progress_pct: p.progress_pct,
          budget: p.budget ?? 0,
          start_date: p.start_date ?? '',
          expected_end_date: p.expected_end_date ?? '',
          blocks: data!.blocks.filter((b) => b.project_id === p.id).length,
          tasks_total: projectTasks.length,
          tasks_verified: projectTasks.filter((t) => t.status === 'completed').length,
          tasks_awaiting_verification: projectTasks.filter((t) => t.status === 'ongoing').length,
          materials_stocked: data!.inventory.filter((i) => i.project_id === p.id).length,
          pending_requests: data!.requests.filter(
            (r) => r.project_id === p.id && r.status === 'pending',
          ).length,
          logs_submitted: logs.filter((l) => l.status !== 'draft').length,
          logs_draft: logs.filter((l) => l.status === 'draft').length,
          workers_logged: data!.attendance
            .filter((a) => a.project_id === p.id)
            .reduce((s, a) => s + a.count, 0),
        }
      }),
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="analytics-scope">
          Project scope
        </label>
        <select
          id="analytics-scope"
          value={effectiveScope}
          onChange={(e) => setScope(e.target.value)}
          className="h-9 min-w-0 max-w-[240px] flex-1 rounded-lg border border-[rgba(56,58,55,0.5)] bg-surface-input px-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40 sm:flex-none"
        >
          {canSeePortfolio && <option value="all">All my projects</option>}
          {(memberships ?? []).map((m) => (
            <option key={m.projectId} value={m.projectId}>
              {m.projectName}
            </option>
          ))}
        </select>

        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-surface-container-high px-3 text-xs font-medium text-muted transition-colors hover:text-on-surface disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>

        <button
          onClick={exportEverything}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-background transition-colors hover:bg-primary-container"
        >
          <Download className="h-3.5 w-3.5" />
          Export summary
        </button>
      </div>

      <KpiStrip kpis={kpis} showProjectCount={showProjectName} />

      <MaterialsSection
        inventory={data.inventory}
        transactions={data.transactions}
        requests={data.requests}
        projectNameById={projectNameById}
        showProjectName={showProjectName}
        today={today}
      />

      <ProgressSection
        projects={data.projects}
        blocks={data.blocks}
        milestones={data.milestones}
        tasks={data.tasks}
        projectNameById={projectNameById}
        showProjectName={showProjectName}
        today={today}
      />

      <ManpowerSection attendance={data.attendance} />

      <WorkflowSection
        projects={data.projects}
        logs={data.logs}
        tasks={data.tasks}
        memberNames={data.memberNames}
        today={today}
      />
    </div>
  )
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-48 rounded-lg" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    </div>
  )
}
