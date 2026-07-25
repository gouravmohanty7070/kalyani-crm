'use client'

import { formatDistanceToNow, parseISO } from 'date-fns'
import { History } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { useDailyLogEvents, type DailyLogEventRow } from '@/hooks/use-daily-logs'
import { cn, formatDate } from '@/lib/utils'

const DOT_CLASS: Record<string, string> = {
  draft: 'bg-muted',
  submitted: 'bg-primary',
  verified: 'bg-status-ongoing',
  approved: 'bg-status-completed',
}

function eventLabel(event: DailyLogEventRow): string {
  if (event.from_status === null) {
    return event.to_status === 'draft' ? 'Draft created' : 'Log created and submitted'
  }

  switch (event.to_status) {
    case 'draft':
      return 'Sent back for revision'
    case 'submitted':
      return 'Submitted'
    case 'verified':
      return 'Verified'
    case 'approved':
      return 'Approved'
    default:
      return 'Status updated'
  }
}

interface WorkflowHistoryProps {
  logId: string
  /** userId -> full name, resolved server-side by the caller. */
  names?: Record<string, string>
}

export function WorkflowHistory({ logId, names }: WorkflowHistoryProps) {
  const { data: events, isLoading } = useDailyLogEvents(logId)

  return (
    <div className="rounded-xl bg-surface-container p-5 inner-glow">
      <h3 className="mb-4 flex items-center gap-2 text-label text-muted">
        <History className="h-3.5 w-3.5 text-primary" />
        Workflow History
      </h3>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-3/4" />
        </div>
      ) : !events || events.length === 0 ? (
        <p className="text-sm text-muted">No workflow activity recorded yet.</p>
      ) : (
        <ol className="relative space-y-4 border-l border-[rgba(56,58,55,0.5)] pl-5">
          {events.map((event) => {
            const actorName = event.actor_id
              ? (names?.[event.actor_id] ?? 'Unknown user')
              : 'System'
            const createdAt = parseISO(event.created_at)

            return (
              <li key={event.id} className="relative">
                <span
                  className={cn(
                    'absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-surface-container',
                    DOT_CLASS[event.to_status] ?? 'bg-muted',
                  )}
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-on-surface">{eventLabel(event)}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {actorName}
                  <span className="mx-1.5 text-[rgba(56,58,55,0.9)]">&middot;</span>
                  {formatDate(event.created_at, 'dd MMM, h:mm a')}
                </p>
                <p className="mt-0.5 text-xs text-primary/80">
                  {formatDistanceToNow(createdAt, { addSuffix: true })}
                </p>
                {event.note && <p className="mt-1 text-xs text-muted">{event.note}</p>}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
