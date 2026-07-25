'use client'

import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Layers,
  Settings2,
  Undo2,
  User,
  type LucideIcon,
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { formatNumber } from '@/lib/utils'
import type { MaterialTransaction, TransactionType } from '@/hooks/use-inventory'

interface TypeConfig {
  label: string
  icon: LucideIcon
  /** Prefix for the quantity — `adjusted` sets an absolute value rather than a delta. */
  sign: '+' | '-' | '='
  accent: string
  chip: string
}

export const TX_TYPE_CONFIG: Record<TransactionType, TypeConfig> = {
  received: {
    label: 'Received',
    icon: ArrowDownLeft,
    sign: '+',
    accent: 'text-status-completed',
    chip: 'bg-status-completed/15 text-status-completed',
  },
  issued: {
    label: 'Issued',
    icon: ArrowUpRight,
    sign: '-',
    accent: 'text-status-delayed',
    chip: 'bg-status-delayed/15 text-status-delayed',
  },
  returned: {
    label: 'Returned',
    icon: Undo2,
    sign: '+',
    accent: 'text-status-ongoing',
    chip: 'bg-status-ongoing/15 text-status-ongoing',
  },
  adjusted: {
    label: 'Adjusted',
    icon: Settings2,
    sign: '=',
    accent: 'text-muted',
    chip: 'bg-surface-container-higher text-muted',
  },
}

interface TransactionRowProps {
  tx: MaterialTransaction
}

export function TransactionRow({ tx }: TransactionRowProps) {
  const config = TX_TYPE_CONFIG[tx.type]
  const Icon = config.icon
  const loggedAt = parseISO(tx.created_at)
  const hasDestination = !!tx.block_name

  return (
    <div className="rounded-xl bg-surface-container-high p-4">
      <div className="flex items-start gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${config.chip}`}
          aria-hidden="true"
        >
          <Icon className="h-5 w-5" />
        </span>

        <div className="min-w-0 flex-1">
          {/* Material + direction + signed quantity */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-on-surface">{tx.material_name}</p>
              <span
                className={`mt-1 inline-block rounded-full px-2 py-0.5 text-label font-semibold uppercase ${config.chip}`}
              >
                {config.label}
              </span>
            </div>
            <p className={`shrink-0 text-right font-headline text-base font-bold ${config.accent}`}>
              {config.sign}
              {formatNumber(tx.quantity)}
              {tx.material_unit && (
                <span className="ml-1 text-xs font-medium text-muted">{tx.material_unit}</span>
              )}
            </p>
          </div>

          {/* Destination / source — the whole point of this row */}
          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-surface-input px-2.5 py-2">
            <Layers
              className={`h-3.5 w-3.5 shrink-0 ${hasDestination ? 'text-primary' : 'text-muted'}`}
              aria-hidden="true"
            />
            {hasDestination ? (
              <span className="flex min-w-0 flex-wrap items-center gap-1 text-xs font-semibold uppercase tracking-wide text-primary">
                <span className="truncate">{tx.block_name}</span>
                {tx.milestone_name ? (
                  <>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{tx.milestone_name}</span>
                  </>
                ) : (
                  <span className="font-medium normal-case tracking-normal text-muted">
                    · no milestone set
                  </span>
                )}
              </span>
            ) : (
              <span className="text-xs text-muted">General site use</span>
            )}
          </div>

          {/* Who + when */}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1">
              <User className="h-3 w-3 shrink-0" aria-hidden="true" />
              {tx.logged_by_name ?? 'Unknown user'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{format(loggedAt, 'd MMM, h:mm a')}</span>
          </div>

          {tx.notes?.trim() && (
            <p className="mt-2 border-l-2 border-[rgba(56,58,55,0.5)] pl-2 text-xs text-muted">
              {tx.notes.trim()}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
