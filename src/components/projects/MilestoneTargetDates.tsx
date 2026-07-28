'use client'

import { useEffect, useState } from 'react'
import { CalendarClock, Check, X } from 'lucide-react'
import { useUpdateMilestoneDates } from '@/hooks/use-milestones'
import { formatDate, todayAtSite } from '@/lib/utils'

interface MilestoneTargetDatesProps {
  milestoneId: string
  plannedStart: string | null
  plannedEnd: string | null
  status: string
  canEdit: boolean
}

/**
 * Target start/end for a milestone. These are the only inputs behind the
 * delay reporting on the Analytics page, so the empty state nudges for them
 * rather than hiding.
 */
export function MilestoneTargetDates({
  milestoneId,
  plannedStart,
  plannedEnd,
  status,
  canEdit,
}: MilestoneTargetDatesProps) {
  const [editing, setEditing] = useState(false)
  const [start, setStart] = useState(plannedStart ?? '')
  const [end, setEnd] = useState(plannedEnd ?? '')
  const updateDates = useUpdateMilestoneDates()

  useEffect(() => {
    setStart(plannedStart ?? '')
    setEnd(plannedEnd ?? '')
  }, [plannedStart, plannedEnd])

  const today = todayAtSite()
  const overdue = !!plannedEnd && status !== 'completed' && plannedEnd < today
  const invalid = !!start && !!end && end < start

  async function handleSave() {
    if (invalid) return
    await updateDates.mutateAsync({
      milestoneId,
      plannedStart: start || null,
      plannedEnd: end || null,
    })
    setEditing(false)
  }

  if (editing) {
    return (
      <div className="flex flex-wrap items-end gap-2 px-4 py-3">
        <label className="flex flex-col gap-1">
          <span className="text-label text-muted">TARGET START</span>
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className="h-9 rounded-lg border border-[rgba(56,58,55,0.5)] bg-surface-input px-2 text-xs text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-label text-muted">TARGET END</span>
          <input
            type="date"
            value={end}
            min={start || undefined}
            onChange={(e) => setEnd(e.target.value)}
            className="h-9 rounded-lg border border-[rgba(56,58,55,0.5)] bg-surface-input px-2 text-xs text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </label>

        <button
          onClick={handleSave}
          disabled={updateDates.isPending || invalid}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-background disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          Save
        </button>
        <button
          onClick={() => {
            setStart(plannedStart ?? '')
            setEnd(plannedEnd ?? '')
            setEditing(false)
          }}
          disabled={updateDates.isPending}
          className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs text-muted hover:text-on-surface"
        >
          <X className="h-3.5 w-3.5" />
          Cancel
        </button>

        {invalid && (
          <p className="w-full text-xs text-error">Target end cannot be before target start.</p>
        )}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 px-4 py-2.5">
      <CalendarClock className={`h-3.5 w-3.5 shrink-0 ${overdue ? 'text-error' : 'text-muted'}`} />

      {plannedStart || plannedEnd ? (
        <p className="min-w-0 flex-1 truncate text-xs text-muted">
          Target{' '}
          <span className="text-on-surface">
            {plannedStart ? formatDate(plannedStart, 'dd MMM') : '—'} to{' '}
            {plannedEnd ? formatDate(plannedEnd, 'dd MMM yyyy') : '—'}
          </span>
          {overdue && <span className="ml-2 font-medium text-error">Overdue</span>}
        </p>
      ) : (
        <p className="min-w-0 flex-1 text-xs text-muted">No target dates set</p>
      )}

      {canEdit && (
        <button
          onClick={() => setEditing(true)}
          className="shrink-0 text-xs font-medium text-primary transition-colors hover:text-primary-container"
        >
          {plannedStart || plannedEnd ? 'Edit' : 'Set dates'}
        </button>
      )}
    </div>
  )
}
