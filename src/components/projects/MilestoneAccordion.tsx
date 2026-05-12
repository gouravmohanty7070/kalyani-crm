'use client'

import { useState, useCallback } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { ChevronDown, Trash2 } from 'lucide-react'
import { StatusBadge } from '@/components/ui/Badge'
import { ProgressRing, ProgressBar } from '@/components/ui/ProgressRing'
import { TaskChecklistItem } from './TaskChecklistItem'
import { AddTaskForm } from './AddTaskForm'
import { useReorderTasks } from '@/hooks/use-tasks'
import { useDeleteMilestone } from '@/hooks/use-milestones'
import type { MilestoneRow } from '@/hooks/use-blocks'

interface MilestoneAccordionProps {
  milestone: MilestoneRow
  canEdit: boolean
  blockName?: string
}

export function MilestoneAccordion({ milestone, canEdit, blockName }: MilestoneAccordionProps) {
  const [expanded, setExpanded] = useState(false)
  const tasks = [...milestone.checklist_tasks].sort((a, b) => a.sort_order - b.sort_order)
  const completedTasks = tasks.filter((t) => t.status === 'completed').length
  const reorderTasks = useReorderTasks()
  const deleteMilestone = useDeleteMilestone()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (!over || active.id === over.id) return

      const oldIndex = tasks.findIndex((t) => t.id === active.id)
      const newIndex = tasks.findIndex((t) => t.id === over.id)
      if (oldIndex === -1 || newIndex === -1) return

      const reordered = arrayMove(tasks, oldIndex, newIndex)
      reorderTasks.mutate({ orderedIds: reordered.map((t) => t.id) })
    },
    [tasks, reorderTasks],
  )

  const statusDot =
    milestone.status === 'completed'
      ? 'bg-status-completed'
      : milestone.status === 'ongoing'
        ? 'bg-primary'
        : 'bg-surface-container-higher'

  return (
    <div className="overflow-hidden rounded-xl bg-surface-container inner-glow">
      {/* Header — click to expand */}
      <button
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-surface-input/50"
      >
        {/* Small progress ring */}
        <ProgressRing value={milestone.progress_pct} size={36} strokeWidth={3} className="shrink-0" />

        {/* Title + subtitle */}
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-on-surface">{milestone.name}</h3>
          <div className="mt-0.5 flex items-center gap-2 text-label text-text-muted">
            {blockName && <span>{blockName.toUpperCase()}</span>}
            <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
            <span className="capitalize">{milestone.status}</span>
          </div>
        </div>

        {/* Task count */}
        <span className="hidden shrink-0 text-xs text-text-muted sm:block">
          {completedTasks}/{tasks.length} tasks
        </span>

        {/* Expand chevron */}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-text-muted transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Expanded body */}
      <div
        className="grid transition-[grid-template-rows] duration-200 ease-out"
        style={{ gridTemplateRows: expanded ? '1fr' : '0fr' }}
      >
        <div className="overflow-hidden">
          {/* Progress bar + status */}
          <div className="flex items-center gap-3 border-t border-[rgba(56,58,55,0.5)] px-4 py-3">
            <StatusBadge status={milestone.status} dot />
            <ProgressBar value={milestone.progress_pct} showLabel size="sm" className="flex-1" />
          </div>

          {/* Tasks on warm background */}
          <div className="bg-surface-container-high">
            {tasks.length > 0 ? (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                  {tasks.map((task) => (
                    <TaskChecklistItem key={task.id} task={task} canEdit={canEdit} />
                  ))}
                </SortableContext>
              </DndContext>
            ) : (
              <p className="px-4 py-4 text-xs text-text-muted">No tasks in this milestone.</p>
            )}
          </div>

          {/* Actions */}
          {canEdit && (
            <div className="border-t border-[rgba(56,58,55,0.5)] bg-surface-container">
              <AddTaskForm milestoneId={milestone.id} nextSortOrder={tasks.length > 0 ? Math.max(...tasks.map((t) => t.sort_order ?? 0)) + 1 : 0} />
              {tasks.length === 0 && (
                <button
                  onClick={() => deleteMilestone.mutate(milestone.id)}
                  disabled={deleteMilestone.isPending}
                  className="flex w-full items-center gap-2 px-4 py-2 text-xs text-status-delayed/60 transition-colors hover:bg-error/10 hover:text-error"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete milestone
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
