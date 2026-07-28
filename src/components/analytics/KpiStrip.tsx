'use client'

import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  HardHat,
  IndianRupee,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react'
import type { Kpis } from '@/lib/analytics'
import { formatNumber } from '@/lib/utils'

/** Compact rupee figure. Full crore/lakh values do not fit a KPI tile. */
function shortCurrency(amount: number): string {
  if (amount >= 10_000_000) return `${(amount / 10_000_000).toFixed(2)} Cr`
  if (amount >= 100_000) return `${(amount / 100_000).toFixed(1)} L`
  return formatNumber(amount)
}

interface KpiStripProps {
  kpis: Kpis
  showProjectCount: boolean
}

export function KpiStrip({ kpis, showProjectCount }: KpiStripProps) {
  const tiles = [
    showProjectCount && {
      label: 'ACTIVE PROJECTS',
      value: String(kpis.activeProjects),
      hint: `${kpis.projectCount} in total`,
      icon: <ClipboardList className="h-4 w-4" />,
      tone: 'default' as const,
    },
    {
      label: 'AVG PROGRESS',
      value: `${kpis.avgProgress}%`,
      hint: `${formatNumber(kpis.tasksCompleted)} of ${formatNumber(kpis.tasksTotal)} items verified`,
      icon: <TrendingUp className="h-4 w-4" />,
      tone: 'default' as const,
    },
    {
      label: 'AWAITING VERIFICATION',
      value: String(kpis.tasksAwaitingVerification),
      hint: 'marked by supervisor',
      icon: <CheckCircle2 className="h-4 w-4" />,
      tone: kpis.tasksAwaitingVerification > 0 ? ('warn' as const) : ('default' as const),
    },
    {
      label: 'STOCK TO REORDER',
      value: String(kpis.lowStockCount),
      hint: 'at or below reorder level',
      icon: <AlertTriangle className="h-4 w-4" />,
      tone: kpis.lowStockCount > 0 ? ('danger' as const) : ('default' as const),
    },
    {
      label: 'REQUESTS PENDING',
      value: String(kpis.pendingRequests),
      hint: 'awaiting approval',
      icon: <ShoppingCart className="h-4 w-4" />,
      tone: kpis.pendingRequests > 0 ? ('warn' as const) : ('default' as const),
    },
    {
      label: 'WORKERS (7 DAYS)',
      value: formatNumber(kpis.workersLast7Days),
      hint: `${kpis.logsLast7Days} log${kpis.logsLast7Days === 1 ? '' : 's'} filed`,
      icon: <HardHat className="h-4 w-4" />,
      tone: 'default' as const,
    },
    showProjectCount && {
      label: 'PAST END DATE',
      value: String(kpis.overdueProjects),
      hint: 'still open',
      icon: <Users className="h-4 w-4" />,
      tone: kpis.overdueProjects > 0 ? ('danger' as const) : ('default' as const),
    },
    {
      label: 'TOTAL BUDGET',
      value: `₹${shortCurrency(kpis.totalBudget)}`,
      hint: 'approved',
      icon: <IndianRupee className="h-4 w-4" />,
      tone: 'default' as const,
    },
  ].filter(Boolean) as {
    label: string
    value: string
    hint: string
    icon: React.ReactNode
    tone: 'default' | 'warn' | 'danger'
  }[]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="inner-glow rounded-xl bg-surface-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-label text-muted">{tile.label}</p>
            <span
              className={
                tile.tone === 'danger'
                  ? 'text-error'
                  : tile.tone === 'warn'
                    ? 'text-status-low'
                    : 'text-primary'
              }
            >
              {tile.icon}
            </span>
          </div>
          <p className="mt-1.5 font-headline text-2xl font-semibold text-on-surface">
            {tile.value}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted">{tile.hint}</p>
        </div>
      ))}
    </div>
  )
}
