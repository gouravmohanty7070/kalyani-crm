'use client'

import { useState } from 'react'
import {
  BarChart3,
  TrendingUp,
  CheckCircle2,
  Users,
  AlertTriangle,
  Package,
  IndianRupee,
  ClipboardList,
} from 'lucide-react'
import { Topbar } from '@/components/layout/Topbar'
import { Select } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { CardSkeleton } from '@/components/ui/Skeleton'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { KPICard } from '@/components/dashboard/KPICard'
import { SimpleBarChart } from '@/components/dashboard/SimpleBarChart'
import { useProjects } from '@/hooks/use-projects'
import { useReportData } from '@/hooks/use-reports'
import { useUser } from '@/hooks/use-user'
import { formatCurrency } from '@/lib/utils'

export default function ReportsPage() {
  const { isLoading: userLoading } = useUser()
  const { data: projects, isLoading: projectsLoading } = useProjects()
  const [selectedProjectId, setSelectedProjectId] = useState('')

  const { data: report, isLoading: reportLoading, error: reportError } = useReportData(selectedProjectId)

  const isLoading = userLoading || projectsLoading

  if (isLoading) {
    return (
      <>
        <Topbar title="Reports" />
        <div className="px-4 py-6 lg:px-6">
          <CardSkeleton />
        </div>
      </>
    )
  }

  const projectOptions = (projects ?? []).map((p) => ({ value: p.id, label: p.name }))

  // Format daily productivity for chart (show short date labels)
  const productivityData = (report?.daily_productivity ?? []).map((d) => ({
    date: new Date(d.date + 'T00:00:00').toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    }),
    completed: d.completed,
  }))

  // Format labour data for chart
  const labourData = (report?.labour ?? []).map((l) => ({
    type: l.worker_type.replace('_', ' '),
    count: l.total_count,
  }))

  // Milestone stacked data
  const milestoneChartData = report
    ? [
        { name: 'Completed', value: report.milestones.completed, fill: '#22c55e' },
        { name: 'Ongoing', value: report.milestones.ongoing, fill: '#3b82f6' },
        { name: 'Pending', value: report.milestones.pending, fill: '#d6d3d1' },
      ]
    : []

  const totalPendingApprovals = report
    ? report.pending_approvals.purchase_requests + report.pending_approvals.daily_logs
    : 0

  const totalStockAlerts = report
    ? report.stock_status.low + report.stock_status.critical
    : 0

  return (
    <>
      <Topbar title="Reports" />
      <div className="mx-auto max-w-5xl px-4 py-6 lg:px-6">
        {/* Project selector */}
        <div className="mb-5">
          <Select
            label="Project"
            options={[{ value: '', label: '— Select project —' }, ...projectOptions]}
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          />
        </div>

        {!selectedProjectId ? (
          <EmptyState
            icon={<BarChart3 className="h-7 w-7" />}
            title="Select a project"
            description="Choose a project to view reports and KPIs."
          />
        ) : reportLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : reportError ? (
          <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
            Failed to load report: {reportError.message}
          </div>
        ) : report ? (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
              {/* Progress */}
              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-card">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-stone-500">Project Progress</p>
                    <p className="mt-1 text-2xl font-bold text-stone-900">
                      {Math.round(report.project.progress_pct)}%
                    </p>
                    <p className="mt-0.5 text-xs text-stone-400 capitalize">
                      {report.project.status.replace('_', ' ')}
                    </p>
                  </div>
                  <ProgressRing value={report.project.progress_pct} size={44} strokeWidth={4} />
                </div>
              </div>

              <KPICard
                title="Tasks Completed"
                value={report.tasks.completed}
                subtitle={`${report.tasks.total} total tasks`}
                icon={<CheckCircle2 className="h-5 w-5" />}
                color="green"
              />

              <KPICard
                title="Labour (7 days)"
                value={report.labour.reduce((s, l) => s + l.total_count, 0)}
                subtitle={`${report.labour.length} worker types`}
                icon={<Users className="h-5 w-5" />}
                color="blue"
              />

              <KPICard
                title="Pending Approvals"
                value={totalPendingApprovals}
                subtitle={`${report.pending_approvals.purchase_requests} PRs, ${report.pending_approvals.daily_logs} logs`}
                icon={<ClipboardList className="h-5 w-5" />}
                color={totalPendingApprovals > 0 ? 'yellow' : 'stone'}
              />

              <KPICard
                title="Material Alerts"
                value={totalStockAlerts}
                subtitle={`${report.stock_status.critical} critical, ${report.stock_status.low} low`}
                icon={<AlertTriangle className="h-5 w-5" />}
                color={report.stock_status.critical > 0 ? 'red' : totalStockAlerts > 0 ? 'yellow' : 'green'}
              />

              <KPICard
                title="Blocks"
                value={`${report.blocks.completed}/${report.blocks.total}`}
                subtitle={`${report.blocks.in_progress} in progress`}
                icon={<Package className="h-5 w-5" />}
                color="brand"
              />

              <KPICard
                title="Milestones"
                value={`${report.milestones.completed}/${report.milestones.total}`}
                subtitle={`${report.milestones.ongoing} ongoing`}
                icon={<TrendingUp className="h-5 w-5" />}
                color="blue"
              />

              <KPICard
                title="Budget"
                value={report.project.budget != null ? formatCurrency(report.project.budget) : '—'}
                subtitle="Allocated budget"
                icon={<IndianRupee className="h-5 w-5" />}
                color="stone"
              />
            </div>

            {/* Charts */}
            <div className="grid gap-4 lg:grid-cols-2">
              <SimpleBarChart
                data={productivityData}
                xKey="date"
                yKey="completed"
                title="Tasks Completed (Last 7 Days)"
                color="#22c55e"
              />

              <SimpleBarChart
                data={labourData}
                xKey="type"
                yKey="count"
                title="Labour by Type (Last 7 Days)"
                color="#3b82f6"
              />
            </div>

            {/* Milestone breakdown bar */}
            {report.milestones.total > 0 && (
              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-card">
                <h3 className="mb-3 text-sm font-semibold text-stone-700">
                  Milestone Status Breakdown
                </h3>
                <div className="flex h-6 overflow-hidden rounded-full bg-stone-100">
                  {milestoneChartData.map(
                    (seg) =>
                      seg.value > 0 && (
                        <div
                          key={seg.name}
                          style={{
                            width: `${(seg.value / report.milestones.total) * 100}%`,
                            backgroundColor: seg.fill,
                          }}
                          className="flex items-center justify-center text-[10px] font-medium text-white transition-all"
                          title={`${seg.name}: ${seg.value}`}
                        >
                          {seg.value > 0 && report.milestones.total <= 20 ? seg.value : ''}
                        </div>
                      ),
                  )}
                </div>
                <div className="mt-2 flex gap-4 text-xs text-stone-500">
                  {milestoneChartData.map((seg) => (
                    <div key={seg.name} className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: seg.fill }}
                      />
                      {seg.name}: {seg.value}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </>
  )
}
