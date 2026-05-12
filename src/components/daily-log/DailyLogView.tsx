'use client'

import { CheckCircle2, ArrowLeftCircle } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useUpdateLogStatus, type DailyLogRow } from '@/hooks/use-daily-logs'
import { formatDate } from '@/lib/utils'

const STATUS_CONFIG: Record<
  string,
  { label: string; variant: 'pending' | 'ongoing' | 'completed' | 'info' | 'default' }
> = {
  draft: { label: 'Draft', variant: 'default' },
  submitted: { label: 'Submitted', variant: 'pending' },
  verified: { label: 'Verified', variant: 'ongoing' },
  approved: { label: 'Approved', variant: 'completed' },
}

interface DailyLogViewProps {
  log: DailyLogRow
  userRole: string | null
  projectId: string
}

export function DailyLogView({ log, userRole, projectId }: DailyLogViewProps) {
  const updateStatus = useUpdateLogStatus()

  const cfg = STATUS_CONFIG[log.status] ?? STATUS_CONFIG.draft
  const isPending = updateStatus.isPending

  const canVerify =
    (userRole === 'site_incharge' || userRole === 'site_engineer') &&
    log.status === 'submitted'
  const canApprove =
    (userRole === 'owner' || userRole === 'project_manager') &&
    log.status === 'verified'
  const canReject =
    (userRole === 'owner' || userRole === 'project_manager') &&
    (log.status === 'submitted' || log.status === 'verified')

  function handleAction(newStatus: 'verified' | 'approved' | 'draft') {
    updateStatus.mutate({ logId: log.id, status: newStatus, projectId })
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-xl bg-surface-container p-5 inner-glow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted">{formatDate(log.log_date, 'EEEE, dd MMM yyyy')}</p>
            {log.weather && (
              <p className="mt-0.5 text-xs text-text-muted">Weather: {log.weather}</p>
            )}
          </div>
          <Badge variant={cfg.variant} dot>
            {cfg.label}
          </Badge>
        </div>
        {log.summary && (
          <p className="mt-3 text-sm text-on-surface">{log.summary}</p>
        )}
      </div>

      {/* Attendance */}
      {log.attendance_records.length > 0 && (
        <div className="rounded-xl bg-surface-container p-5 inner-glow">
          <h3 className="mb-3 text-label text-text-muted">Attendance</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[rgba(56,58,55,0.5)] text-label text-text-muted">
                  <th className="pb-2 pr-4 font-medium">Worker Type</th>
                  <th className="pb-2 pr-4 font-medium">Count</th>
                  <th className="pb-2 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {log.attendance_records.map((a) => (
                  <tr key={a.id} className="border-b border-[rgba(56,58,55,0.3)]">
                    <td className="py-2.5 pr-4 capitalize text-muted">
                      {a.worker_type.replace('_', ' ')}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-on-surface">{a.count}</td>
                    <td className="py-2.5 text-text-muted">{a.notes ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="text-xs font-medium text-on-surface">
                  <td className="pt-2.5">Total</td>
                  <td className="pt-2.5">
                    {log.attendance_records.reduce((sum, a) => sum + a.count, 0)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Work Entries */}
      {log.daily_work_entries.length > 0 && (
        <div className="rounded-xl bg-surface-container p-5 inner-glow">
          <h3 className="mb-3 text-label text-text-muted">Work Done</h3>
          <div className="space-y-2">
            {log.daily_work_entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg bg-surface-container-high p-3 text-sm text-on-surface"
              >
                {entry.description}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      {(canVerify || canApprove || canReject) && (
        <div className="flex justify-end gap-2">
          {canReject && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleAction('draft')}
              isLoading={isPending}
            >
              <ArrowLeftCircle className="h-4 w-4" /> Send Back
            </Button>
          )}
          {canVerify && (
            <Button
              variant="success"
              size="sm"
              onClick={() => handleAction('verified')}
              isLoading={isPending}
            >
              <CheckCircle2 className="h-4 w-4" /> Verify
            </Button>
          )}
          {canApprove && (
            <Button
              variant="success"
              size="sm"
              onClick={() => handleAction('approved')}
              isLoading={isPending}
            >
              <CheckCircle2 className="h-4 w-4" /> Approve
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
