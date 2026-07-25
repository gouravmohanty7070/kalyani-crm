'use client'

import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { Plus, Trash2, Save, Send, CloudSun, Clock } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input, Textarea, Select } from '@/components/ui/Input'
import { DailyLogPhotoUpload } from '@/components/daily-log/DailyLogPhotoUpload'
import { useSubmitDailyLog, type SubmitDailyLogInput } from '@/hooks/use-daily-logs'
import { formatDate } from '@/lib/utils'

const WORKER_TYPES = [
  { value: 'concrete', label: 'Concrete' },
  { value: 'shuttering', label: 'Shuttering' },
  { value: 'steel_bending', label: 'Steel Bending' },
  { value: 'brick_joint', label: 'Brick Joint' },
  { value: 'plaster', label: 'Plaster' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'plumbing', label: 'Plumbing' },
  { value: 'other', label: 'Other' },
]

interface AttendanceEntry {
  worker_type: string
  count: number
  notes: string
}

interface WorkEntry {
  block_id: string | null
  milestone_id: string | null
  description: string
}

interface BlockOption {
  id: string
  name: string
  milestones: { id: string; name: string }[]
}

interface DailyLogFormProps {
  projectId: string
  date: string
  blocks: BlockOption[]
  /** Id of the existing draft row, when one has already been saved. */
  draftId?: string | null
  draft?: {
    weather: string
    summary: string
    attendance: AttendanceEntry[]
    work_entries: WorkEntry[]
  }
}

export function DailyLogForm({ projectId, date, blocks, draftId, draft }: DailyLogFormProps) {
  const submitLog = useSubmitDailyLog()

  const [weather, setWeather] = useState(draft?.weather ?? '')
  const [summary, setSummary] = useState(draft?.summary ?? '')

  // Null on the first render so the server-rendered markup matches.
  const [now, setNow] = useState<Date | null>(null)
  const [logId, setLogId] = useState<string | null>(draftId ?? null)

  useEffect(() => {
    setNow(new Date())
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (draftId) setLogId(draftId)
  }, [draftId])

  const [attendance, setAttendance] = useState<AttendanceEntry[]>(
    draft?.attendance?.length
      ? draft.attendance
      : [{ worker_type: 'concrete', count: 0, notes: '' }],
  )

  const [workEntries, setWorkEntries] = useState<WorkEntry[]>(
    draft?.work_entries?.length
      ? draft.work_entries
      : [{ block_id: null, milestone_id: null, description: '' }],
  )

  function addAttendanceRow() {
    setAttendance((prev) => [...prev, { worker_type: 'other', count: 0, notes: '' }])
  }

  function removeAttendanceRow(idx: number) {
    setAttendance((prev) => prev.filter((_, i) => i !== idx))
  }

  function updateAttendance(idx: number, field: keyof AttendanceEntry, value: string | number) {
    setAttendance((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    )
  }

  function addWorkEntry() {
    setWorkEntries((prev) => [...prev, { block_id: null, milestone_id: null, description: '' }])
  }

  function removeWorkEntry(idx: number) {
    setWorkEntries((prev) => prev.filter((_, i) => i !== idx))
  }

  function updateWorkEntry(idx: number, field: keyof WorkEntry, value: string | null) {
    setWorkEntries((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row
        const updated = { ...row, [field]: value }
        if (field === 'block_id') updated.milestone_id = null
        return updated
      }),
    )
  }

  function getMilestonesForBlock(blockId: string | null) {
    if (!blockId) return []
    return blocks.find((b) => b.id === blockId)?.milestones ?? []
  }

  function buildInput(status: 'draft' | 'submitted'): SubmitDailyLogInput {
    return {
      project_id: projectId,
      log_date: date,
      weather,
      summary,
      status,
      attendance: attendance
        .filter((a) => a.count > 0)
        .map((a) => ({
          worker_type: a.worker_type,
          count: a.count,
          notes: a.notes || undefined,
        })),
      work_entries: workEntries
        .filter((w) => w.description.trim())
        .map((w) => ({
          block_id: w.block_id,
          milestone_id: w.milestone_id,
          description: w.description,
        })),
    }
  }

  async function handleSubmit(status: 'draft' | 'submitted') {
    const saved = await submitLog.mutateAsync(buildInput(status)).catch(() => null)
    if (saved) setLogId(saved.id)
  }

  /** Photos need a row to attach to, so save the log as a draft on demand. */
  async function ensureDailyLogId(): Promise<string | null> {
    if (logId) return logId

    try {
      const saved = await submitLog.mutateAsync(buildInput('draft'))
      setLogId(saved.id)
      return saved.id
    } catch {
      // useSubmitDailyLog already surfaced the reason via toast.
      return null
    }
  }

  return (
    <div className="space-y-5">
      {/* Log date + live clock — this is the time the log will be stamped with */}
      <div className="rounded-xl bg-surface-container p-5 inner-glow">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-label text-muted">Log Date</p>
            <p className="mt-0.5 font-headline text-base font-semibold text-on-surface">
              {formatDate(date, 'EEEE, dd MMM yyyy')}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-surface-container-high px-3 py-2">
            <Clock className="h-4 w-4 shrink-0 text-primary" />
            <span className="text-sm tabular-nums text-on-surface">
              {now
                ? `Submitting at ${format(now, 'h:mm:ss a')}, ${format(now, 'EEE dd MMM yyyy')}`
                : 'Reading current time…'}
            </span>
          </div>
        </div>
      </div>

      {/* Site Remarks */}
      <div className="rounded-xl bg-surface-container p-5 inner-glow">
        <h3 className="mb-4 text-label text-muted">Site Remarks</h3>
        <div className="space-y-3">
          <Input
            label="Weather"
            value={weather}
            onChange={(e) => setWeather(e.target.value)}
            placeholder="e.g. Sunny, 34°C"
            leftIcon={<CloudSun className="h-4 w-4" />}
          />
          <Textarea
            label="Summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Brief summary of today's work..."
            rows={4}
          />
        </div>
      </div>

      {/* Attendance */}
      <div className="rounded-xl bg-surface-container p-5 inner-glow">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-label text-muted">Attendance</h3>
          <Button variant="ghost" size="sm" onClick={addAttendanceRow}>
            <Plus className="h-3.5 w-3.5" /> Add Row
          </Button>
        </div>
        <div className="space-y-2">
          {attendance.map((row, idx) => (
            <div key={idx} className="flex items-end gap-2 rounded-lg bg-surface-container-high p-3">
              <Select
                label={idx === 0 ? 'Worker Type' : undefined}
                options={WORKER_TYPES}
                value={row.worker_type}
                onChange={(e) => updateAttendance(idx, 'worker_type', e.target.value)}
                wrapperClassName="flex-1"
              />
              <Input
                label={idx === 0 ? 'Count' : undefined}
                type="number"
                min={0}
                value={String(row.count)}
                onChange={(e) => updateAttendance(idx, 'count', parseInt(e.target.value) || 0)}
                wrapperClassName="w-20"
              />
              <Input
                label={idx === 0 ? 'Notes' : undefined}
                value={row.notes}
                onChange={(e) => updateAttendance(idx, 'notes', e.target.value)}
                placeholder="Optional"
                wrapperClassName="flex-1"
              />
              {attendance.length > 1 && (
                <button
                  onClick={() => removeAttendanceRow(idx)}
                  aria-label="Remove attendance row"
                  className="mb-0.5 flex h-10 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-error/10 hover:text-error"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Work Entries */}
      <div className="rounded-xl bg-surface-container p-5 inner-glow">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-label text-muted">Work Entries</h3>
          <Button variant="ghost" size="sm" onClick={addWorkEntry}>
            <Plus className="h-3.5 w-3.5" /> Add Entry
          </Button>
        </div>
        <div className="space-y-3">
          {workEntries.map((entry, idx) => {
            const milestones = getMilestonesForBlock(entry.block_id)

            return (
              <div key={idx} className="rounded-lg bg-surface-container-high p-3">
                <div className="mb-2 flex items-end gap-2">
                  <Select
                    label="Block"
                    options={[
                      { value: '', label: '— Select block —' },
                      ...blocks.map((b) => ({ value: b.id, label: b.name })),
                    ]}
                    value={entry.block_id ?? ''}
                    onChange={(e) =>
                      updateWorkEntry(idx, 'block_id', e.target.value || null)
                    }
                    wrapperClassName="flex-1"
                  />
                  <Select
                    label="Milestone"
                    options={[
                      { value: '', label: '— Select milestone —' },
                      ...milestones.map((m) => ({ value: m.id, label: m.name })),
                    ]}
                    value={entry.milestone_id ?? ''}
                    onChange={(e) =>
                      updateWorkEntry(idx, 'milestone_id', e.target.value || null)
                    }
                    wrapperClassName="flex-1"
                    disabled={!entry.block_id}
                  />
                  {workEntries.length > 1 && (
                    <button
                      onClick={() => removeWorkEntry(idx)}
                      aria-label="Remove work entry"
                      className="mb-0.5 flex h-10 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-error/10 hover:text-error"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <Input
                  label="Description"
                  value={entry.description}
                  onChange={(e) => updateWorkEntry(idx, 'description', e.target.value)}
                  placeholder="What was done at this location?"
                />
              </div>
            )
          })}
        </div>
      </div>

      {/* Site Photos */}
      <DailyLogPhotoUpload dailyLogId={logId} ensureDailyLogId={ensureDailyLogId} />

      {/* Actions */}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="outline"
          className="order-2 sm:order-1"
          onClick={() => handleSubmit('draft')}
          isLoading={submitLog.isPending}
          disabled={submitLog.isPending}
        >
          <Save className="h-4 w-4" /> Save Draft
        </Button>
        <Button
          className="order-1 sm:order-2"
          onClick={() => handleSubmit('submitted')}
          isLoading={submitLog.isPending}
          disabled={submitLog.isPending}
        >
          <Send className="h-4 w-4" /> Submit Log
        </Button>
      </div>
    </div>
  )
}
