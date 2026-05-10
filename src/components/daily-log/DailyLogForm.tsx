'use client'

import { useState } from 'react'
import { Plus, Trash2, Save, Send } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input, Textarea, Select } from '@/components/ui/Input'
import { Card } from '@/components/ui/Card'
import { useSubmitDailyLog, type SubmitDailyLogInput } from '@/hooks/use-daily-logs'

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
  /** Pre-fill for editing a draft */
  draft?: {
    weather: string
    summary: string
    attendance: AttendanceEntry[]
    work_entries: WorkEntry[]
  }
}

export function DailyLogForm({ projectId, date, blocks, draft }: DailyLogFormProps) {
  const submitLog = useSubmitDailyLog()

  const [weather, setWeather] = useState(draft?.weather ?? '')
  const [summary, setSummary] = useState(draft?.summary ?? '')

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

  async function handleSubmit(status: 'draft' | 'submitted') {
    const filteredAttendance = attendance.filter((a) => a.count > 0)
    const filteredWork = workEntries.filter((w) => w.description.trim())

    const input: SubmitDailyLogInput = {
      project_id: projectId,
      log_date: date,
      weather,
      summary,
      status,
      attendance: filteredAttendance.map((a) => ({
        worker_type: a.worker_type,
        count: a.count,
        notes: a.notes || undefined,
      })),
      work_entries: filteredWork.map((w) => ({
        block_id: w.block_id,
        milestone_id: w.milestone_id,
        description: w.description,
      })),
    }

    await submitLog.mutateAsync(input)
  }

  return (
    <div className="space-y-5">
      {/* Weather + Summary */}
      <Card padding="md">
        <h3 className="mb-3 text-sm font-semibold text-stone-700">General</h3>
        <div className="space-y-3">
          <Input
            label="Weather"
            value={weather}
            onChange={(e) => setWeather(e.target.value)}
            placeholder="e.g. Sunny, 34°C"
          />
          <Textarea
            label="Summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Brief summary of today's work..."
            rows={3}
          />
        </div>
      </Card>

      {/* Attendance */}
      <Card padding="md">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-stone-700">Attendance</h3>
          <Button variant="outline" size="sm" onClick={addAttendanceRow}>
            <Plus className="h-3.5 w-3.5" /> Add Row
          </Button>
        </div>
        <div className="space-y-2">
          {attendance.map((row, idx) => (
            <div key={idx} className="flex items-end gap-2">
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
                  className="mb-0.5 rounded p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Work Entries */}
      <Card padding="md">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-stone-700">Work Done Today</h3>
          <Button variant="outline" size="sm" onClick={addWorkEntry}>
            <Plus className="h-3.5 w-3.5" /> Add Entry
          </Button>
        </div>
        <div className="space-y-3">
          {workEntries.map((entry, idx) => {
            const milestones = getMilestonesForBlock(entry.block_id)

            return (
              <div key={idx} className="rounded-lg border border-stone-100 p-3">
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
                      className="mb-0.5 rounded p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-500"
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
      </Card>

      {/* Actions */}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => handleSubmit('draft')}
          isLoading={submitLog.isPending}
          disabled={submitLog.isPending}
        >
          <Save className="h-4 w-4" /> Save Draft
        </Button>
        <Button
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
