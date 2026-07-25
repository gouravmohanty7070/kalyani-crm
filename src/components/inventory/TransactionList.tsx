'use client'

import { useMemo, useState } from 'react'
import { format, isToday, isYesterday, parseISO } from 'date-fns'
import { PackageSearch } from 'lucide-react'
import { Select } from '@/components/ui/Input'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import { TransactionRow, TX_TYPE_CONFIG } from './TransactionRow'
import type { MaterialTransaction, TransactionType } from '@/hooks/use-inventory'

type TypeFilter = 'all' | TransactionType

const TX_ORDER: TransactionType[] = ['received', 'issued', 'returned', 'adjusted']

const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...TX_ORDER.map((type) => ({ value: type, label: TX_TYPE_CONFIG[type].label })),
]

/** Sentinel for transactions that were not tied to any block. */
const NO_BLOCK = '__none__'

function dayKey(iso: string): string {
  return format(parseISO(iso), 'yyyy-MM-dd')
}

function dayLabel(key: string): string {
  const date = parseISO(key)
  if (isToday(date)) return 'Today'
  if (isYesterday(date)) return 'Yesterday'
  return format(date, 'dd MMM yyyy')
}

interface TransactionListProps {
  transactions: MaterialTransaction[]
  isLoading?: boolean
  blocks: { id: string; name: string }[]
}

export function TransactionList({ transactions, isLoading, blocks }: TransactionListProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [blockFilter, setBlockFilter] = useState<string>('all')

  const typeCounts = useMemo(() => {
    const counts: Record<TypeFilter, number> = {
      all: transactions.length,
      received: 0,
      issued: 0,
      returned: 0,
      adjusted: 0,
    }
    for (const tx of transactions) counts[tx.type] += 1
    return counts
  }, [transactions])

  const filtered = useMemo(
    () =>
      transactions.filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false
        if (blockFilter === 'all') return true
        if (blockFilter === NO_BLOCK) return !tx.block_id
        return tx.block_id === blockFilter
      }),
    [transactions, typeFilter, blockFilter],
  )

  // Transactions arrive newest-first, so insertion order keeps the days sorted.
  const groups = useMemo(() => {
    const byDay = new Map<string, MaterialTransaction[]>()
    for (const tx of filtered) {
      const key = dayKey(tx.created_at)
      const bucket = byDay.get(key)
      if (bucket) bucket.push(tx)
      else byDay.set(key, [tx])
    }
    return [...byDay.entries()]
  }, [filtered])

  const blockOptions = useMemo(
    () => [
      { value: 'all', label: 'All blocks' },
      ...blocks.map((b) => ({ value: b.id, label: b.name })),
      { value: NO_BLOCK, label: 'General site use' },
    ],
    [blocks],
  )

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="rounded-xl bg-surface-container p-4 inner-glow">
        <p className="text-label font-medium text-muted">Filter by type</p>
        <div className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1">
          {TYPE_FILTERS.map((filter) => {
            const active = typeFilter === filter.value
            const count = typeCounts[filter.value]
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setTypeFilter(filter.value)}
                className={`flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-primary/15 text-primary ring-1 ring-primary/40'
                    : 'bg-surface-input text-muted hover:text-on-surface'
                }`}
                aria-pressed={active}
              >
                {filter.label}
                <span className="text-xs opacity-70">{count}</span>
              </button>
            )
          })}
        </div>

        <div className="mt-3">
          <Select
            label="Filter by block"
            options={blockOptions}
            value={blockFilter}
            onChange={(e) => setBlockFilter(e.target.value)}
          />
        </div>
      </div>

      {/* Grouped feed */}
      {groups.length === 0 ? (
        <div className="rounded-xl bg-surface-container inner-glow">
          <EmptyState
            icon={<PackageSearch className="h-7 w-7" />}
            title="No matching transactions"
            description={
              transactions.length === 0
                ? 'No material has been received or issued for this project yet.'
                : 'Try a different type or block filter to see more history.'
            }
          />
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(([key, dayTransactions]) => (
            <section key={key}>
              <div className="sticky top-0 z-10 -mx-1 bg-surface/95 px-1 py-2 backdrop-blur">
                <div className="flex items-center gap-2">
                  <h3 className="font-headline text-sm font-semibold text-on-surface">
                    {dayLabel(key)}
                  </h3>
                  <span className="text-label text-muted">
                    {dayTransactions.length}{' '}
                    {dayTransactions.length === 1 ? 'entry' : 'entries'}
                  </span>
                  <span className="h-px flex-1 bg-[rgba(56,58,55,0.5)]" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-1 space-y-2">
                {dayTransactions.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Legend so the arrows/colours are never ambiguous on-site */}
      <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-xl bg-surface-container p-4 inner-glow">
        {TX_ORDER.map((type) => {
          const config = TX_TYPE_CONFIG[type]
          const Icon = config.icon
          return (
            <span key={type} className="flex items-center gap-1.5 text-xs text-muted">
              <Icon className={`h-3.5 w-3.5 ${config.accent}`} aria-hidden="true" />
              {config.label} <span className="opacity-70">({config.sign}qty)</span>
            </span>
          )
        })}
      </div>
    </div>
  )
}
