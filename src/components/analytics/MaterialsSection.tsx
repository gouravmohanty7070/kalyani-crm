'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertTriangle, Package, ShoppingCart } from 'lucide-react'
import { ChartCard, ChartEmpty, SectionHeading } from './ChartCard'
import { AXIS_PROPS, CHART_COLORS, GRID_PROPS, TOOLTIP_PROPS } from './chart-theme'
import {
  consumptionByBlock,
  lowStock,
  materialFlow,
  requestAging,
  type AnalyticsInventory,
  type AnalyticsPurchaseRequest,
  type AnalyticsTransaction,
} from '@/lib/analytics'
import { formatDate, formatNumber } from '@/lib/utils'

interface MaterialsSectionProps {
  inventory: AnalyticsInventory[]
  transactions: AnalyticsTransaction[]
  requests: AnalyticsPurchaseRequest[]
  projectNameById: Map<string, string>
  showProjectName: boolean
  today: string
}

const SEVERITY_STYLES: Record<string, string> = {
  out: 'bg-error/15 text-error',
  critical: 'bg-status-critical/15 text-status-critical',
  low: 'bg-status-low/15 text-status-low',
}

const SEVERITY_LABEL: Record<string, string> = {
  out: 'Out of stock',
  critical: 'Critical',
  low: 'Low',
}

export function MaterialsSection({
  inventory,
  transactions,
  requests,
  projectNameById,
  showProjectName,
  today,
}: MaterialsSectionProps) {
  const low = lowStock(inventory)
  const flow = materialFlow(transactions)
  const consumption = consumptionByBlock(transactions)
  const pending = requestAging(requests, today)

  const issuedTotal = transactions
    .filter((t) => t.type === 'issued')
    .reduce((s, t) => s + t.quantity, 0)

  return (
    <div className="space-y-4">
      <SectionHeading
        title="Materials & procurement"
        description="Stock at risk, where material is going, and what is waiting for approval"
        icon={<Package className="h-4 w-4" />}
      />

      <ChartCard
        title="Stock needing a purchase"
        subtitle={
          low.length > 0
            ? `${low.length} of ${inventory.length} stocked material${inventory.length === 1 ? '' : 's'} at or below its reorder level`
            : 'Every stocked material is above its reorder level'
        }
        exportName="low-stock"
        exportRows={low.map((r) => ({
          project: projectNameById.get(r.project_id) ?? '',
          material: r.material_name,
          available: r.available_qty,
          unit: r.unit,
          reorder_threshold: r.reorder_threshold,
          shortfall: r.shortfall,
          severity: SEVERITY_LABEL[r.severity],
        }))}
      >
        {low.length === 0 ? (
          <ChartEmpty
            message={
              inventory.length === 0
                ? 'No materials are stocked against this scope yet.'
                : 'Nothing is below its reorder level right now.'
            }
          />
        ) : (
          <ul className="space-y-2">
            {low.map((row) => (
              <li
                key={row.id}
                className="flex items-center gap-3 rounded-lg bg-surface-container-high px-3 py-2.5"
              >
                <AlertTriangle
                  className={`h-4 w-4 shrink-0 ${row.severity === 'low' ? 'text-status-low' : 'text-error'}`}
                />

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-on-surface">
                    {row.material_name}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {showProjectName && `${projectNameById.get(row.project_id) ?? '—'} · `}
                    {formatNumber(row.available_qty)} {row.unit} left of{' '}
                    {formatNumber(Number(row.reorder_threshold))} {row.unit} reorder level
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${SEVERITY_STYLES[row.severity]}`}
                  >
                    {SEVERITY_LABEL[row.severity]}
                  </span>
                  {row.shortfall > 0 && (
                    <p className="mt-1 text-xs text-muted">
                      order {formatNumber(row.shortfall)} {row.unit}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Received vs issued"
          subtitle="Total quantity per material since the project started"
          exportName="material-flow"
          exportRows={flow}
        >
          {flow.length === 0 ? (
            <ChartEmpty message="No material transactions recorded in this scope yet." />
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(180, flow.length * 46)}>
              <BarChart data={flow} layout="vertical" margin={{ left: 4, right: 16 }}>
                <CartesianGrid {...GRID_PROPS} horizontal={false} vertical />
                <XAxis type="number" {...AXIS_PROPS} />
                <YAxis type="category" dataKey="material" width={96} {...AXIS_PROPS} />
                <Tooltip {...TOOLTIP_PROPS} />
                <Legend wrapperStyle={{ fontSize: 11, color: '#9a9b97' }} />
                <Bar
                  dataKey="received"
                  name="Received"
                  fill={CHART_COLORS.completed}
                  radius={[0, 4, 4, 0]}
                />
                <Bar
                  dataKey="issued"
                  name="Issued"
                  fill={CHART_COLORS.primary}
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Where material was issued"
          subtitle={
            issuedTotal > 0
              ? `${formatNumber(Math.round(issuedTotal))} units issued across ${consumption.length} block${consumption.length === 1 ? '' : 's'}`
              : 'Issued quantity grouped by block'
          }
          exportName="consumption-by-block"
          exportRows={consumption}
        >
          {consumption.length === 0 ? (
            <ChartEmpty message="Nothing has been issued to a block yet." />
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(180, consumption.length * 46)}>
              <BarChart data={consumption} layout="vertical" margin={{ left: 4, right: 16 }}>
                <CartesianGrid {...GRID_PROPS} horizontal={false} vertical />
                <XAxis type="number" {...AXIS_PROPS} />
                <YAxis type="category" dataKey="label" width={110} {...AXIS_PROPS} />
                <Tooltip {...TOOLTIP_PROPS} />
                <Bar dataKey="issued" name="Issued" radius={[0, 4, 4, 0]}>
                  {consumption.map((row) => (
                    <Cell
                      key={row.label}
                      fill={
                        row.label.startsWith('Not tagged')
                          ? CHART_COLORS.pending
                          : CHART_COLORS.primary
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      <ChartCard
        title="Purchase requests waiting"
        subtitle={
          pending.length > 0
            ? `${pending.length} pending, oldest waiting ${pending[0] ? Math.max(...pending.map((p) => p.ageDays)) : 0} day(s)`
            : 'Nothing is waiting for approval'
        }
        exportName="pending-purchase-requests"
        exportRows={pending.map((r) => ({
          project: projectNameById.get(r.project_id) ?? '',
          material: r.material_name,
          quantity: r.quantity,
          unit: r.unit,
          urgency: r.urgency,
          raised_on: r.created_at.slice(0, 10),
          waiting_days: r.ageDays,
        }))}
      >
        {pending.length === 0 ? (
          <ChartEmpty message="No pending purchase requests in this scope." />
        ) : (
          <ul className="space-y-2">
            {pending.map((row) => (
              <li
                key={row.id}
                className="flex items-center gap-3 rounded-lg bg-surface-container-high px-3 py-2.5"
              >
                <ShoppingCart
                  className={`h-4 w-4 shrink-0 ${row.urgency === 'high' ? 'text-error' : 'text-muted'}`}
                />

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-on-surface">
                    {formatNumber(row.quantity)} {row.unit} · {row.material_name}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {showProjectName && `${projectNameById.get(row.project_id) ?? '—'} · `}
                    raised {formatDate(row.created_at, 'dd MMM')}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      row.urgency === 'high'
                        ? 'bg-error/15 text-error'
                        : row.urgency === 'medium'
                          ? 'bg-status-low/15 text-status-low'
                          : 'bg-surface-container-higher text-muted'
                    }`}
                  >
                    {row.urgency}
                  </span>
                  <p className="mt-1 text-xs text-muted">
                    {row.ageDays === 0 ? 'today' : `${row.ageDays}d waiting`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </ChartCard>
    </div>
  )
}
