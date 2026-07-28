'use client'

import { Download } from 'lucide-react'
import { downloadCsv, type CsvRow } from '@/lib/csv'
import { cn } from '@/lib/utils'

interface ChartCardProps {
  title: string
  subtitle?: string
  /** Rows behind the visual, offered as a CSV download when present. */
  exportRows?: readonly CsvRow[]
  exportName?: string
  action?: React.ReactNode
  className?: string
  children: React.ReactNode
}

export function ChartCard({
  title,
  subtitle,
  exportRows,
  exportName,
  action,
  className,
  children,
}: ChartCardProps) {
  const canExport = !!exportRows && exportRows.length > 0

  return (
    <section className={cn('inner-glow rounded-xl bg-surface-card p-4', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-headline text-sm font-semibold text-on-surface">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {action}
          {canExport && (
            <button
              onClick={() =>
                downloadCsv(exportName ?? title.toLowerCase().replace(/\s+/g, '-'), exportRows)
              }
              className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-muted transition-colors hover:bg-surface-container-high hover:text-primary"
              title={`Download ${title} as CSV`}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
          )}
        </div>
      </div>

      {children}
    </section>
  )
}

export function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="flex h-32 items-center justify-center rounded-lg bg-surface-container-high/40 px-4">
      <p className="text-center text-xs text-muted">{message}</p>
    </div>
  )
}

export function SectionHeading({
  title,
  description,
  icon,
}: {
  title: string
  description?: string
  icon?: React.ReactNode
}) {
  return (
    <div className="mb-3 flex items-center gap-2">
      {icon && <span className="text-primary">{icon}</span>}
      <div>
        <h2 className="font-headline text-base font-semibold text-on-surface">{title}</h2>
        {description && <p className="text-xs text-muted">{description}</p>}
      </div>
    </div>
  )
}
