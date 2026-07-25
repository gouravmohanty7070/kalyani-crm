'use client'

import { CheckCircle2, ArrowLeftCircle, CloudSun, Send, ShieldCheck, Stamp } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { DailyLogPhotoUpload } from '@/components/daily-log/DailyLogPhotoUpload'
import { WorkflowHistory } from '@/components/daily-log/WorkflowHistory'
import {
  useDailyLogPeople,
  useUpdateLogStatus,
  type DailyLogRow,
  type WorkEntryRow,
} from '@/hooks/use-daily-logs'
import { useUser } from '@/hooks/use-user'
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

/** "steel_bending" -> "Steel Bending" */
function humaniseWorkerType(value: string): string {
  return value
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

/** "25 Jul 2026 at 3:42 PM" */
function formatStamp(timestamp: string): string {
  return `${formatDate(timestamp, 'dd MMM yyyy')} at ${formatDate(timestamp, 'h:mm a')}`
}

function workEntryLocation(entry: WorkEntryRow): string {
  const parts = [entry.blocks?.name, entry.milestones?.name].filter(Boolean)
  return parts.length > 0 ? parts.join(' / ').toUpperCase() : 'General site work'
}

interface SignOffRowProps {
  icon: React.ReactNode
  action: string
  name: string
  timestamp: string | null
}

function SignOffRow({ icon, action, name, timestamp }: SignOffRowProps) {
  return (
    <div className="flex items-start gap-3 rounded-lg bg-surface-container-high p-3">
      <span className="mt-0.5 shrink-0 text-primary">{icon}</span>
      <div className="min-w-0">
        <p className="text-sm text-on-surface">
          <span className="text-muted">{action} by</span> {name}
        </p>
        <p className="mt-0.5 text-xs text-muted">
          {timestamp ? `${action} ${formatStamp(timestamp)}` : 'Time not recorded'}
        </p>
      </div>
    </div>
  )
}

interface DailyLogViewProps {
  log: DailyLogRow
  userRole: string | null
  projectId: string
}

export function DailyLogView({ log, userRole, projectId }: DailyLogViewProps) {
  const updateStatus = useUpdateLogStatus()
  const { user } = useUser()
  const { data: names } = useDailyLogPeople(log.id)

  // The submitter can still add photos they forgot, until the log is verified.
  const canAddPhotos = !!user && user.id === log.submitted_by && log.status === 'submitted'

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

  const nameFor = (userId: string | null) =>
    userId ? (names?.[userId] ?? 'Unknown user') : 'Unknown user'

  const totalWorkers = log.attendance_records.reduce((sum, a) => sum + a.count, 0)

  function handleAction(newStatus: 'verified' | 'approved' | 'draft') {
    updateStatus.mutate({ logId: log.id, status: newStatus, projectId })
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-xl bg-surface-container p-5 inner-glow">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-label text-muted">Daily Log</p>
            <h2 className="mt-0.5 font-headline text-lg font-semibold text-on-surface">
              {formatDate(log.log_date, 'EEEE, dd MMM yyyy')}
            </h2>
          </div>
          <Badge variant={cfg.variant} dot>
            {cfg.label}
          </Badge>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <CloudSun className="h-4 w-4 shrink-0 text-primary" />
          <p className="text-sm text-on-surface">
            <span className="text-muted">Weather:</span> {log.weather?.trim() || 'Not recorded'}
          </p>
        </div>

        <div className="mt-3 border-t border-[rgba(56,58,55,0.5)] pt-3">
          <p className="text-label text-muted">Summary</p>
          <p className="mt-1 whitespace-pre-line text-sm text-on-surface">
            {log.summary?.trim() || 'No summary was written for this day.'}
          </p>
        </div>
      </div>

      {/* Who did what, and exactly when */}
      <div className="rounded-xl bg-surface-container p-5 inner-glow">
        <h3 className="mb-3 text-label text-muted">Sign-offs</h3>
        <div className="space-y-2">
          <SignOffRow
            icon={<Send className="h-4 w-4" />}
            action="Submitted"
            name={nameFor(log.submitted_by)}
            timestamp={log.submitted_at}
          />
          {log.verified_by && (
            <SignOffRow
              icon={<ShieldCheck className="h-4 w-4" />}
              action="Verified"
              name={nameFor(log.verified_by)}
              timestamp={log.verified_at}
            />
          )}
          {log.approved_by && (
            <SignOffRow
              icon={<Stamp className="h-4 w-4" />}
              action="Approved"
              name={nameFor(log.approved_by)}
              timestamp={log.approved_at}
            />
          )}
        </div>
      </div>

      {/* Attendance */}
      <div className="rounded-xl bg-surface-container p-5 inner-glow">
        <h3 className="mb-3 text-label text-muted">Attendance</h3>
        {log.attendance_records.length === 0 ? (
          <p className="text-sm text-muted">No attendance was recorded for this day.</p>
        ) : (
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[22rem] text-left text-sm">
              <thead>
                <tr className="border-b border-[rgba(56,58,55,0.5)] text-label text-muted">
                  <th className="pb-2 pr-4 font-medium">Worker Type</th>
                  <th className="pb-2 pr-4 font-medium">Count</th>
                  <th className="pb-2 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {log.attendance_records.map((a) => (
                  <tr key={a.id} className="border-b border-[rgba(56,58,55,0.3)]">
                    <td className="py-2.5 pr-4 text-on-surface">
                      {humaniseWorkerType(a.worker_type)}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-on-surface">{a.count}</td>
                    <td className="py-2.5 text-muted">{a.notes?.trim() || '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="text-sm font-semibold text-on-surface">
                  <td className="pt-3 pr-4">Total</td>
                  <td className="pt-3 pr-4 text-primary">{totalWorkers}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Work Entries */}
      <div className="rounded-xl bg-surface-container p-5 inner-glow">
        <h3 className="mb-3 text-label text-muted">Work Done</h3>
        {log.daily_work_entries.length === 0 ? (
          <p className="text-sm text-muted">No work entries were recorded for this day.</p>
        ) : (
          <div className="space-y-2">
            {log.daily_work_entries.map((entry) => (
              <div key={entry.id} className="rounded-lg bg-surface-container-high p-3">
                <p className="text-label font-medium tracking-wide text-primary">
                  {workEntryLocation(entry)}
                </p>
                <p className="mt-1.5 whitespace-pre-line text-sm text-on-surface">
                  {entry.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Photos */}
      <DailyLogPhotoUpload dailyLogId={log.id} canUpload={canAddPhotos} names={names} />

      {/* Workflow history */}
      <WorkflowHistory logId={log.id} names={names} />

      {/* Action Buttons */}
      {(canVerify || canApprove || canReject) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          {canReject && (
            <Button
              variant="outline"
              onClick={() => handleAction('draft')}
              isLoading={isPending}
              className="order-2 sm:order-1"
            >
              <ArrowLeftCircle className="h-4 w-4" /> Send Back
            </Button>
          )}
          {canVerify && (
            <Button
              variant="success"
              onClick={() => handleAction('verified')}
              isLoading={isPending}
              className="order-1 sm:order-2"
            >
              <CheckCircle2 className="h-4 w-4" /> Verify
            </Button>
          )}
          {canApprove && (
            <Button
              variant="success"
              onClick={() => handleAction('approved')}
              isLoading={isPending}
              className="order-1 sm:order-2"
            >
              <CheckCircle2 className="h-4 w-4" /> Approve
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
