'use client'

import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { formatNumber } from '@/lib/utils'
import { Skeleton } from '@/components/ui/Skeleton'
import type { MaterialFlow } from '@/hooks/use-inventory'

interface MaterialFlowSummaryProps {
  flows: MaterialFlow[]
  isLoading?: boolean
}

export function MaterialFlowSummary({ flows, isLoading }: MaterialFlowSummaryProps) {
  if (isLoading) {
    return <Skeleton className="h-40 rounded-xl" />
  }

  if (flows.length === 0) return null

  return (
    <div className="rounded-xl bg-surface-container p-5 inner-glow">
      <h3 className="font-headline text-sm font-semibold text-on-surface">Received vs Issued</h3>
      <p className="mt-0.5 text-xs text-muted">Running totals per material for this project.</p>

      <div className="mt-4 space-y-2">
        {flows.map((flow) => {
          const total = Math.max(flow.received + flow.returned, flow.issued, 1)
          const receivedPct = ((flow.received + flow.returned) / total) * 100
          const issuedPct = (flow.issued / total) * 100

          return (
            <div key={flow.material_id} className="rounded-xl bg-surface-container-high p-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="min-w-0 truncate text-sm font-medium text-on-surface">
                  {flow.material_name}
                </p>
                <p className="shrink-0 text-xs text-muted">
                  Balance{' '}
                  <span className="font-semibold text-on-surface">
                    {formatNumber(flow.net)} {flow.unit}
                  </span>
                </p>
              </div>

              <div className="mt-2.5 space-y-2">
                <div className="flex items-center gap-2">
                  <ArrowDownLeft
                    className="h-3.5 w-3.5 shrink-0 text-status-completed"
                    aria-hidden="true"
                  />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-input">
                    <div
                      className="h-full rounded-full bg-status-completed"
                      style={{ width: `${receivedPct}%` }}
                    />
                  </div>
                  <span className="w-24 shrink-0 text-right text-xs font-semibold text-status-completed">
                    +{formatNumber(flow.received + flow.returned)}
                    <span className="ml-1 font-normal text-muted">{flow.unit}</span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <ArrowUpRight
                    className="h-3.5 w-3.5 shrink-0 text-status-delayed"
                    aria-hidden="true"
                  />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-input">
                    <div
                      className="h-full rounded-full bg-status-delayed"
                      style={{ width: `${issuedPct}%` }}
                    />
                  </div>
                  <span className="w-24 shrink-0 text-right text-xs font-semibold text-status-delayed">
                    -{formatNumber(flow.issued)}
                    <span className="ml-1 font-normal text-muted">{flow.unit}</span>
                  </span>
                </div>
              </div>

              {flow.returned > 0 && (
                <p className="mt-2 text-label text-muted">
                  Includes {formatNumber(flow.returned)} {flow.unit} returned to store
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
