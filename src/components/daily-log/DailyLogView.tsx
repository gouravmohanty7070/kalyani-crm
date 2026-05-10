'use client'

import { CheckCircle2, Clock, Send, ArrowLeftCircle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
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
      <Card padding="md">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-stone-500">{formatDate(log.log_date, 'EEEE, dd MMM yyyy')}</p>
            {log.weather && (
              <p className="mt-0.5 text-xs text-stone-400">Weather: {log.weather}</p>
            )}
          </div>
          <Badge variant={cfg.variant} dot>
            {cfg.label}
          </Badge>
        </div>
        {log.summary && (
          <p className="mt-3 text-sm text-stone-700">{log.summary}</p>
        )}
      </Card>

      {/* Attendance */}
      {log.attendance_records.length > 0 && (
        <Card padding="md">
          <h3 className="mb-2 text-sm font-semibold text-stone-700">Attendance</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-100 text-xs text-stone-500">
                  <th className="pb-2 pr-4 font-medium">Worker Type</th>
                  <th className="pb-2 pr-4 font-medium">Count</th>
                  <th className="pb-2 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {log.attendance_records.map((a) => (
                  <tr key={a.id} className="border-b border-stone-50">
                    <td className="py-2 pr-4 capitalize text-stone-700">
                      {a.worker_type.replace('_', ' ')}
                    </td>
                    <td className="py-2 pr-4 font-medium text-stone-900">{a.count}</td>
                    <td className="py-2 text-stone-500">{a.notes ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="text-xs font-medium text-stone-700">
                  <td className="pt-2">Total</td>
                  <td className="pt-2">
                    {log.attendance_records.reduce((sum, a) => sum + a.count, 0)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}

      {/* Work Entries */}
      {log.daily_work_entries.length > 0 && (
        <Card padding="md">
          <h3 className="mb-2 text-sm font-semibold text-stone-700">Work Done</h3>
          <div className="space-y-2">
            {log.daily_work_entries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-stone-100 p-3 text-sm text-stone-700"
              >
                {entry.description}
              </div>
            ))}
          </div>
        </Card>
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
