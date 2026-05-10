'use client'

import { Badge } from '@/components/ui/Badge'
import type { InventoryRow } from '@/hooks/use-inventory'

function getStockStatus(
  available: number,
  threshold: number | null,
): { label: string; color: string } {
  if (!threshold || threshold === 0) {
    return { label: 'N/A', color: 'bg-stone-100 text-stone-500' }
  }

  const ratio = available / threshold
  if (ratio < 1) return { label: 'Critical', color: 'bg-red-100 text-red-700' }
  if (ratio < 2) return { label: 'Low', color: 'bg-yellow-100 text-yellow-700' }
  return { label: 'Sufficient', color: 'bg-green-100 text-green-700' }
}

interface StockLevelCardProps {
  item: InventoryRow
}

export function StockLevelCard({ item }: StockLevelCardProps) {
  const { material, available_qty, used_qty } = item
  const balance = Number(available_qty) - Number(used_qty)
  const stock = getStockStatus(Number(available_qty), material.reorder_threshold)

  return (
    <div className="flex items-center gap-3 rounded-lg bg-white p-3 shadow-card">
      {/* Category badge */}
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-stone-50 text-xs font-semibold capitalize text-stone-500">
        {material.category === 'running' ? 'R' : 'T'}
      </div>

      {/* Material info */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-stone-900">{material.name}</p>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-stone-500">
          <span>Avail: {Number(available_qty)} {material.unit}</span>
          <span className="text-stone-300">|</span>
          <span>Used: {Number(used_qty)} {material.unit}</span>
        </div>
      </div>

      {/* Stock status */}
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${stock.color}`}>
        {stock.label}
      </span>
    </div>
  )
}
