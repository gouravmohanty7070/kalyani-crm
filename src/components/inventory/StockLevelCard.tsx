'use client'

import type { InventoryRow } from '@/hooks/use-inventory'

function getStockStatus(
  available: number,
  threshold: number | null,
): { label: string; color: string; barColor: string } {
  if (!threshold || threshold === 0) {
    return { label: 'N/A', color: 'bg-surface-container-higher text-text-muted', barColor: 'bg-surface-container-higher' }
  }

  const ratio = available / threshold
  if (ratio < 1) return { label: 'Critical', color: 'bg-error/10 text-error', barColor: 'bg-status-delayed' }
  if (ratio < 2) return { label: 'Low', color: 'bg-status-delayed/10 text-status-delayed', barColor: 'bg-status-on-hold' }
  return { label: 'Sufficient', color: 'bg-status-completed/10 text-status-completed', barColor: 'bg-status-completed' }
}

interface StockLevelCardProps {
  item: InventoryRow
}

export function StockLevelCard({ item }: StockLevelCardProps) {
  const { material, available_qty, used_qty } = item
  const available = Number(available_qty)
  const used = Number(used_qty)
  const total = available + used
  const stock = getStockStatus(available, material.reorder_threshold)
  const barPct = total > 0 ? Math.min(100, (available / total) * 100) : 0

  return (
    <div className="rounded-xl bg-surface-container p-4 inner-glow">
      {/* Header row */}
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold text-on-surface">{material.name}</p>
          <span className="mt-0.5 inline-block rounded-full bg-surface-input px-2 py-0.5 text-[10px] font-medium capitalize text-muted">
            {material.category}
          </span>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${stock.color}`}>
          {stock.label}
        </span>
      </div>

      {/* Stock bar */}
      <div className="mb-3">
        <div className="h-2 overflow-hidden rounded-full bg-surface-input">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${stock.barColor}`}
            style={{ width: `${barPct}%` }}
          />
        </div>
        {material.reorder_threshold != null && material.reorder_threshold > 0 && (
          <p className="mt-1 text-[10px] text-text-muted">
            Threshold: {material.reorder_threshold} {material.unit}
          </p>
        )}
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-label text-text-muted">Available</p>
          <p className="text-sm font-semibold text-on-surface">{available} <span className="text-xs font-normal text-text-muted">{material.unit}</span></p>
        </div>
        <div>
          <p className="text-label text-text-muted">Used</p>
          <p className="text-sm font-semibold text-on-surface">{used} <span className="text-xs font-normal text-text-muted">{material.unit}</span></p>
        </div>
      </div>
    </div>
  )
}
