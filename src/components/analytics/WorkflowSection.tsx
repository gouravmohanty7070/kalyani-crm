'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ClipboardCheck, FileWarning } from 'lucide-react'
import Link from 'next/link'
import { ChartCard, ChartEmpty, SectionHeading } from './ChartCard'
import { AXIS_PROPS, CHART_COLORS, GRID_PROPS, TOOLTIP_PROPS } from './chart-theme'
import {
  logCompliance,
  verificationThroughput,
  type AnalyticsDailyLog,
  type AnalyticsProject,
  type AnalyticsTask,
} from '@/lib/analytics'
import { formatDate } from '@/lib/utils'

interface WorkflowSectionProps {
  projects: AnalyticsProject[]
  logs: AnalyticsDailyLog[]
  tasks: AnalyticsTask[]
  memberNames: Map<string, string>
  today: string
}

export function WorkflowSection({
  projects,
  logs,
  tasks,
  memberNames,
  today,
}: WorkflowSectionProps) {
  const compliance = logCompliance(projects, logs, today)
  const throughput = verificationThroughput(tasks, memberNames)
  const totalDrafts = compliance.reduce((s, c) => s + c.drafts, 0)
  const staleSites = compliance.filter(
    (c) => c.daysSinceLastLog == null || c.daysSinceLastLog > 2,
  ).length

  return (
    <div className="space-y-4">
      <SectionHeading
        title="Team & reporting discipline"
        description="Who is filing daily logs, and who is marking versus verifying work"
        icon={<ClipboardCheck className="h-4 w-4" />}
      />

      <ChartCard
        title="Daily log compliance"
        subtitle={
          staleSites > 0
            ? `${staleSites} of ${compliance.length} site${compliance.length === 1 ? '' : 's'} has not logged in the last 2 days`
            : 'Every site has logged recently'
        }
        exportName="daily-log-compliance"
        exportRows={compliance.map((c) => ({
          project: c.projectName,
          last_log: c.lastLogDate ?? 'never',
          days_since_last_log: c.daysSinceLastLog ?? '',
          logs_last_30_days: c.logsLast30Days,
          unsubmitted_drafts: c.drafts,
        }))}
      >
        {compliance.length === 0 ? (
          <ChartEmpty message="No projects in this scope." />
        ) : (
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-left text-label text-muted">
                  <th className="pb-2 font-medium">PROJECT</th>
                  <th className="pb-2 text-right font-medium">LAST LOG</th>
                  <th className="pb-2 text-right font-medium">GAP</th>
                  <th className="pb-2 text-right font-medium">LOGS / 30D</th>
                  <th className="pb-2 text-right font-medium">DRAFTS</th>
                </tr>
              </thead>
              <tbody>
                {compliance.map((row) => (
                  <tr key={row.projectId} className="border-t border-[rgba(56,58,55,0.5)]">
                    <td className="max-w-[180px] truncate py-2.5 pr-3 text-on-surface">
                      {row.projectName}
                    </td>
                    <td className="py-2.5 text-right text-muted">
                      {row.lastLogDate ? formatDate(row.lastLogDate, 'dd MMM') : 'Never'}
                    </td>
                    <td
                      className={`py-2.5 text-right font-medium ${
                        row.daysSinceLastLog == null || row.daysSinceLastLog > 2
                          ? 'text-error'
                          : 'text-status-completed'
                      }`}
                    >
                      {row.daysSinceLastLog == null
                        ? '—'
                        : row.daysSinceLastLog === 0
                          ? 'today'
                          : `${row.daysSinceLastLog}d`}
                    </td>
                    <td className="py-2.5 text-right text-on-surface">{row.logsLast30Days}</td>
                    <td className="py-2.5 text-right">
                      {row.drafts > 0 ? (
                        <span className="rounded-full bg-status-low/15 px-2 py-0.5 text-[10px] font-semibold text-status-low">
                          {row.drafts}
                        </span>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartCard>

      {totalDrafts > 0 && (
        <div className="flex items-center gap-3 rounded-xl bg-status-low/10 px-4 py-3">
          <FileWarning className="h-4 w-4 shrink-0 text-status-low" />
          <p className="min-w-0 flex-1 text-xs text-on-surface">
            {totalDrafts} daily log{totalDrafts === 1 ? '' : 's'} {totalDrafts === 1 ? 'is' : 'are'}{' '}
            still saved as a draft and will not count towards progress until submitted.
          </p>
          <Link
            href="/daily-log"
            className="shrink-0 text-xs font-semibold text-primary hover:text-primary-container"
          >
            Open daily log
          </Link>
        </div>
      )}

      <ChartCard
        title="Marked vs verified"
        subtitle="Supervisors report work; site incharges sign it off"
        exportName="verification-throughput"
        exportRows={throughput.map((t) => ({
          person: t.name,
          marked_in_progress: t.marked,
          verified_complete: t.verified,
        }))}
      >
        {throughput.length === 0 ? (
          <ChartEmpty message="No checklist items have been marked or verified in this scope yet." />
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(180, throughput.length * 48)}>
            <BarChart data={throughput} layout="vertical" margin={{ left: 4, right: 16 }}>
              <CartesianGrid {...GRID_PROPS} horizontal={false} vertical />
              <XAxis type="number" allowDecimals={false} {...AXIS_PROPS} />
              <YAxis type="category" dataKey="name" width={110} {...AXIS_PROPS} />
              <Tooltip {...TOOLTIP_PROPS} />
              <Legend wrapperStyle={{ fontSize: 11, color: '#9a9b97' }} />
              <Bar
                dataKey="marked"
                name="Marked in progress"
                fill={CHART_COLORS.ongoing}
                radius={[0, 4, 4, 0]}
              />
              <Bar
                dataKey="verified"
                name="Verified complete"
                fill={CHART_COLORS.completed}
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  )
}
