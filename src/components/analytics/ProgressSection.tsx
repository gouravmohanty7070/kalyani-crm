'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CalendarClock, TrendingUp } from 'lucide-react'
import { ChartCard, ChartEmpty, SectionHeading } from './ChartCard'
import { AXIS_PROPS, CHART_COLORS, GRID_PROPS, TOOLTIP_PROPS } from './chart-theme'
import {
  completionTrend,
  milestoneRisk,
  progressByBlock,
  scheduleHealth,
  taskStatusCounts,
  type AnalyticsBlock,
  type AnalyticsMilestone,
  type AnalyticsProject,
  type AnalyticsTask,
} from '@/lib/analytics'
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils'

interface ProgressSectionProps {
  projects: AnalyticsProject[]
  blocks: AnalyticsBlock[]
  milestones: AnalyticsMilestone[]
  tasks: AnalyticsTask[]
  projectNameById: Map<string, string>
  showProjectName: boolean
  today: string
}

const STATUS_FILL = [CHART_COLORS.completed, CHART_COLORS.ongoing, CHART_COLORS.pending]

const VERDICT_STYLES: Record<string, { label: string; className: string }> = {
  overdue: { label: 'Overdue', className: 'bg-error/15 text-error' },
  behind: { label: 'Behind', className: 'bg-status-low/15 text-status-low' },
  on_track: { label: 'On track', className: 'bg-status-ongoing/15 text-status-ongoing' },
  ahead: { label: 'Ahead', className: 'bg-status-completed/15 text-status-completed' },
  done: { label: 'Complete', className: 'bg-status-completed/15 text-status-completed' },
  no_dates: { label: 'No dates', className: 'bg-surface-container-higher text-muted' },
}

export function ProgressSection({
  projects,
  blocks,
  milestones,
  tasks,
  projectNameById,
  showProjectName,
  today,
}: ProgressSectionProps) {
  const statuses = taskStatusCounts(tasks)
  const blockProgress = progressByBlock(blocks, tasks, projectNameById, showProjectName)
  const health = scheduleHealth(projects, today)
  const trend = completionTrend(tasks, 8, today)
  const blockNameById = new Map(blocks.map((b) => [b.id, b.name]))
  const risk = milestoneRisk(milestones, blockNameById, today)
  const trendTotal = trend.reduce((s, p) => s + p.completed, 0)

  return (
    <div className="space-y-4">
      <SectionHeading
        title="Progress & schedule"
        description="How much work is signed off, and whether the programme is keeping up"
        icon={<TrendingUp className="h-4 w-4" />}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Checklist status"
          subtitle={`${formatNumber(tasks.length)} checklist item${tasks.length === 1 ? '' : 's'} in scope`}
          exportName="checklist-status"
          exportRows={statuses.map((s) => ({ status: s.name, tasks: s.value }))}
        >
          {tasks.length === 0 ? (
            <ChartEmpty message="No checklist items in this scope yet." />
          ) : (
            <div className="flex items-center gap-4">
              <ResponsiveContainer width="55%" height={180}>
                <PieChart>
                  <Pie
                    data={statuses}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={44}
                    outerRadius={72}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {statuses.map((entry, i) => (
                      <Cell key={entry.name} fill={STATUS_FILL[i]} />
                    ))}
                  </Pie>
                  <Tooltip {...TOOLTIP_PROPS} />
                </PieChart>
              </ResponsiveContainer>

              <ul className="flex-1 space-y-2">
                {statuses.map((s, i) => (
                  <li key={s.name} className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: STATUS_FILL[i] }}
                    />
                    <span className="min-w-0 flex-1 truncate text-xs text-muted">{s.name}</span>
                    <span className="shrink-0 text-sm font-semibold text-on-surface">
                      {s.value}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Work signed off per week"
          subtitle={
            trendTotal > 0
              ? `${trendTotal} checklist item${trendTotal === 1 ? '' : 's'} verified in the last 8 weeks`
              : 'Verified checklist items, last 8 weeks'
          }
          exportName="completion-trend"
          exportRows={trend}
        >
          {trendTotal === 0 ? (
            <ChartEmpty message="No checklist items have been verified in the last 8 weeks." />
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={trend} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid {...GRID_PROPS} />
                <XAxis
                  dataKey="week"
                  tickFormatter={(v: string) => formatDate(v, 'dd MMM')}
                  {...AXIS_PROPS}
                />
                <YAxis allowDecimals={false} {...AXIS_PROPS} />
                <Tooltip
                  {...TOOLTIP_PROPS}
                  labelFormatter={(v: string) => `Week of ${formatDate(v, 'dd MMM yyyy')}`}
                />
                <Line
                  type="monotone"
                  dataKey="completed"
                  name="Verified"
                  stroke={CHART_COLORS.primary}
                  strokeWidth={2}
                  dot={{ r: 3, fill: CHART_COLORS.primary }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      <ChartCard
        title="Progress by block"
        subtitle="Share of checklist items verified in each block"
        exportName="progress-by-block"
        exportRows={blockProgress.map((b) => ({
          block: b.label,
          progress_pct: b.progress,
          tasks_completed: b.completed,
          tasks_total: b.total,
        }))}
      >
        {blockProgress.length === 0 ? (
          <ChartEmpty message="No blocks in this scope yet." />
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(180, blockProgress.length * 40)}>
            <BarChart data={blockProgress} layout="vertical" margin={{ left: 4, right: 32 }}>
              <CartesianGrid {...GRID_PROPS} horizontal={false} vertical />
              <XAxis type="number" domain={[0, 100]} unit="%" {...AXIS_PROPS} />
              <YAxis
                type="category"
                dataKey="label"
                width={showProjectName ? 160 : 96}
                {...AXIS_PROPS}
              />
              <Tooltip
                {...TOOLTIP_PROPS}
                formatter={(value: number, _name, item) => [
                  `${value}% (${item?.payload?.completed}/${item?.payload?.total} items)`,
                  'Progress',
                ]}
              />
              <Bar dataKey="progress" name="Progress" radius={[0, 4, 4, 0]}>
                {blockProgress.map((row) => (
                  <Cell
                    key={row.label}
                    fill={
                      row.progress >= 75
                        ? CHART_COLORS.completed
                        : row.progress >= 25
                          ? CHART_COLORS.primary
                          : CHART_COLORS.pending
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard
        title="Schedule health"
        subtitle="Work done compared with how much of the programme has already gone"
        exportName="schedule-health"
        exportRows={health.map((h) => ({
          project: h.name,
          status: h.status,
          progress_pct: h.progress,
          timeline_elapsed_pct: h.elapsedPct ?? '',
          variance_pts: h.variance ?? '',
          days_remaining: h.daysRemaining ?? '',
          verdict: VERDICT_STYLES[h.verdict].label,
        }))}
      >
        {health.length === 0 ? (
          <ChartEmpty message="No projects in this scope." />
        ) : (
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-label text-muted">
                  <th className="pb-2 font-medium">PROJECT</th>
                  <th className="pb-2 text-right font-medium">PROGRESS</th>
                  <th className="pb-2 text-right font-medium">TIME GONE</th>
                  <th className="pb-2 text-right font-medium">GAP</th>
                  <th className="pb-2 text-right font-medium">DAYS LEFT</th>
                  <th className="pb-2 text-right font-medium">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {health.map((row) => (
                  <tr key={row.id} className="border-t border-[rgba(56,58,55,0.5)]">
                    <td className="max-w-[180px] truncate py-2.5 pr-3 text-on-surface">
                      {row.name}
                    </td>
                    <td className="py-2.5 text-right text-on-surface">{row.progress}%</td>
                    <td className="py-2.5 text-right text-muted">
                      {row.elapsedPct == null ? '—' : `${row.elapsedPct}%`}
                    </td>
                    <td
                      className={`py-2.5 text-right font-medium ${
                        row.variance == null
                          ? 'text-muted'
                          : row.variance < 0
                            ? 'text-error'
                            : 'text-status-completed'
                      }`}
                    >
                      {row.variance == null ? '—' : `${row.variance > 0 ? '+' : ''}${row.variance}`}
                    </td>
                    <td className="py-2.5 text-right text-muted">
                      {row.daysRemaining == null
                        ? '—'
                        : row.daysRemaining < 0
                          ? `${Math.abs(row.daysRemaining)} late`
                          : row.daysRemaining}
                    </td>
                    <td className="py-2.5 text-right">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${VERDICT_STYLES[row.verdict].className}`}
                      >
                        {VERDICT_STYLES[row.verdict].label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Milestones past their target"
          subtitle={
            risk.withTargets === 0
              ? 'Needs target dates on milestones'
              : `${risk.overdue.length} overdue, ${risk.dueSoon.length} due within a week`
          }
          exportName="milestone-risk"
          exportRows={[...risk.overdue, ...risk.dueSoon].map((r) => ({
            milestone: r.name,
            block: r.blockName,
            status: r.status,
            progress_pct: r.progress,
            target_end: r.plannedEnd,
            days_late: r.daysLate,
          }))}
        >
          {risk.withTargets === 0 ? (
            <ChartEmpty
              message={`None of the ${milestones.length} milestone(s) in scope have a target date yet. Open a block, expand a milestone and use "Set dates" to start tracking delays here.`}
            />
          ) : risk.overdue.length === 0 && risk.dueSoon.length === 0 ? (
            <ChartEmpty message="No milestone is overdue or due within the next week." />
          ) : (
            <ul className="space-y-2">
              {[...risk.overdue, ...risk.dueSoon].slice(0, 8).map((row) => (
                <li
                  key={row.id}
                  className="flex items-center gap-3 rounded-lg bg-surface-container-high px-3 py-2.5"
                >
                  <CalendarClock
                    className={`h-4 w-4 shrink-0 ${row.daysLate > 0 ? 'text-error' : 'text-status-low'}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-on-surface">{row.name}</p>
                    <p className="truncate text-xs text-muted">
                      {row.blockName} · target {formatDate(row.plannedEnd, 'dd MMM')} ·{' '}
                      {row.progress}% done
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-medium ${row.daysLate > 0 ? 'text-error' : 'text-status-low'}`}
                  >
                    {row.daysLate > 0
                      ? `${row.daysLate}d late`
                      : row.daysLate === 0
                        ? 'due today'
                        : `in ${Math.abs(row.daysLate)}d`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </ChartCard>

        <ChartCard
          title="Budget against progress"
          subtitle="Approved budget and the share of it earned by verified work"
          exportName="budget-vs-progress"
          exportRows={projects.map((p) => ({
            project: p.name,
            budget: p.budget ?? 0,
            progress_pct: p.progress_pct,
            earned_value: Math.round(Number(p.budget ?? 0) * (Number(p.progress_pct ?? 0) / 100)),
          }))}
        >
          {projects.length === 0 ? (
            <ChartEmpty message="No projects in this scope." />
          ) : (
            <ul className="space-y-2.5">
              {projects
                .slice()
                .sort((a, b) => Number(b.budget ?? 0) - Number(a.budget ?? 0))
                .map((p) => {
                  const budget = Number(p.budget ?? 0)
                  const progress = Number(p.progress_pct ?? 0)
                  return (
                    <li key={p.id}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate text-sm text-on-surface">{p.name}</span>
                        <span className="shrink-0 text-xs text-muted">
                          {budget > 0 ? formatCurrency(budget) : 'No budget set'}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-container-higher">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.min(progress, 100)}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {progress}% verified
                        {budget > 0 &&
                          ` · ${formatCurrency(Math.round(budget * (progress / 100)))} of work earned`}
                      </p>
                    </li>
                  )
                })}
            </ul>
          )}
        </ChartCard>
      </div>
    </div>
  )
}
