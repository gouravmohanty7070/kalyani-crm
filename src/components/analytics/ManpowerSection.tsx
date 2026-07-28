'use client'

import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { HardHat } from 'lucide-react'
import { ChartCard, ChartEmpty, SectionHeading } from './ChartCard'
import { AXIS_PROPS, CATEGORICAL, CHART_COLORS, GRID_PROPS, TOOLTIP_PROPS } from './chart-theme'
import { manpowerByTrade, manpowerTrend, type AnalyticsAttendance } from '@/lib/analytics'
import { formatDate, formatNumber } from '@/lib/utils'

interface ManpowerSectionProps {
  attendance: AnalyticsAttendance[]
}

export function ManpowerSection({ attendance }: ManpowerSectionProps) {
  const trades = manpowerByTrade(attendance)
  const trend = manpowerTrend(attendance)
  const totalWorkers = attendance.reduce((s, a) => s + a.count, 0)
  const peak = trend.reduce<{ date: string; workers: number } | null>(
    (best, p) => (!best || p.workers > best.workers ? p : best),
    null,
  )
  const avgPerDay = trend.length ? Math.round(totalWorkers / trend.length) : 0

  return (
    <div className="space-y-4">
      <SectionHeading
        title="Manpower"
        description="Headcount reported through daily logs, split by trade"
        icon={<HardHat className="h-4 w-4" />}
      />

      {attendance.length === 0 ? (
        <ChartCard title="Labour on site" subtitle="From daily log attendance">
          <ChartEmpty message="No attendance has been recorded in daily logs for this scope yet." />
        </ChartCard>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <SmallStat label="WORKER-DAYS LOGGED" value={formatNumber(totalWorkers)} />
            <SmallStat label="AVG PER LOGGED DAY" value={formatNumber(avgPerDay)} />
            <SmallStat
              label="PEAK DAY"
              value={peak ? formatNumber(peak.workers) : '—'}
              hint={peak ? formatDate(peak.date, 'dd MMM') : undefined}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="Trade mix"
              subtitle="Share of reported workers by trade"
              exportName="manpower-by-trade"
              exportRows={trades}
            >
              <div className="flex items-center gap-4">
                <ResponsiveContainer width="50%" height={200}>
                  <PieChart>
                    <Pie
                      data={trades}
                      dataKey="workers"
                      nameKey="trade"
                      innerRadius={40}
                      outerRadius={76}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {trades.map((t, i) => (
                        <Cell key={t.trade} fill={CATEGORICAL[i % CATEGORICAL.length]} />
                      ))}
                    </Pie>
                    <Tooltip {...TOOLTIP_PROPS} />
                  </PieChart>
                </ResponsiveContainer>

                <ul className="flex-1 space-y-2">
                  {trades.map((t, i) => (
                    <li key={t.trade} className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: CATEGORICAL[i % CATEGORICAL.length] }}
                      />
                      <span className="min-w-0 flex-1 truncate text-xs capitalize text-muted">
                        {t.trade}
                      </span>
                      <span className="shrink-0 text-xs text-muted">{t.share}%</span>
                      <span className="w-8 shrink-0 text-right text-sm font-semibold text-on-surface">
                        {t.workers}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </ChartCard>

            <ChartCard
              title="Headcount over time"
              subtitle="Workers reported on each day a log was filed"
              exportName="manpower-trend"
              exportRows={trend}
            >
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={trend} margin={{ left: -20, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="manpowerFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_COLORS.primary} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={CHART_COLORS.primary} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...GRID_PROPS} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(v: string) => formatDate(v, 'dd MMM')}
                    {...AXIS_PROPS}
                  />
                  <YAxis allowDecimals={false} {...AXIS_PROPS} />
                  <Tooltip
                    {...TOOLTIP_PROPS}
                    labelFormatter={(v: string) => formatDate(v, 'dd MMM yyyy')}
                  />
                  <Area
                    type="monotone"
                    dataKey="workers"
                    name="Workers"
                    stroke={CHART_COLORS.primary}
                    strokeWidth={2}
                    fill="url(#manpowerFill)"
                    dot={{ r: 3, fill: CHART_COLORS.primary }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </>
      )}
    </div>
  )
}

function SmallStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="inner-glow rounded-xl bg-surface-card p-3">
      <p className="text-label text-muted">{label}</p>
      <p className="mt-1 font-headline text-xl font-semibold text-on-surface">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  )
}
