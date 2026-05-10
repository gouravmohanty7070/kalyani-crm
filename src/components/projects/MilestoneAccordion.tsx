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
import { ProgressBar } from '@/components/ui/ProgressRing'
import { Card } from '@/components/ui/Card'
import { TaskChecklistItem } from './TaskChecklistItem'
import { AddTaskForm } from './AddTaskForm'
import { useReorderTasks } from '@/hooks/use-tasks'
import { useDeleteMilestone } from '@/hooks/use-milestones'
import type { MilestoneRow, TaskRow } from '@/hooks/use-blocks'

interface MilestoneAccordionProps {
  milestone: MilestoneRow
  canEdit: boolean
}

export function MilestoneAccordion({ milestone, canEdit }: MilestoneAccordionProps) {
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

  return (
    <Card padding="none" className="overflow-hidden">
      {/* Header — click to expand */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-stone-50"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-stone-900">{milestone.name}</h3>
            <StatusBadge status={milestone.status} dot />
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {completedTasks}/{tasks.length} tasks
          </p>
          <ProgressBar value={milestone.progress_pct} showLabel size="sm" className="mt-2" />
        </div>

        {/* Expand chevron */}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-stone-400 transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Body — expanded */}
      {expanded && (
        <div className="border-t border-stone-100">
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
            <p className="px-4 py-3 text-xs text-stone-400">No tasks in this milestone.</p>
          )}

          {/* Add task + delete milestone actions */}
          {canEdit && (
            <div className="border-t border-stone-50">
              <AddTaskForm milestoneId={milestone.id} nextSortOrder={tasks.length} />
              {tasks.length === 0 && (
                <button
                  onClick={() => deleteMilestone.mutate(milestone.id)}
                  disabled={deleteMilestone.isPending}
                  className="flex w-full items-center gap-2 px-4 py-2 text-xs text-red-400 transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete milestone
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
