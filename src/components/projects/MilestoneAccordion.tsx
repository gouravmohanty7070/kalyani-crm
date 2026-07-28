'use client'

import { useCallback, useState } from 'react'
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
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, GripVertical, Trash2 } from 'lucide-react'
import { StatusBadge } from '@/components/ui/Badge'
import { ProgressRing, ProgressBar } from '@/components/ui/ProgressRing'
import { TaskChecklistItem } from './TaskChecklistItem'
import { AddTaskForm } from './AddTaskForm'
import { MilestoneTargetDates } from './MilestoneTargetDates'
import { useReorderTasks } from '@/hooks/use-tasks'
import { useDeleteMilestone } from '@/hooks/use-milestones'
import {
  canCreateStructure,
  canDeleteStructure,
  canReorderStructure,
  canSetMilestoneTargets,
} from '@/utils/permissions'
import type { UserRole } from '@/types/roles'
import type { MilestoneRow } from '@/hooks/use-blocks'

interface MilestoneAccordionProps {
  milestone: MilestoneRow
  role: UserRole | null
  blockName?: string
  nameFor?: (userId: string | null) => string | null
}

export function MilestoneAccordion({
  milestone,
  role,
  blockName,
  nameFor,
}: MilestoneAccordionProps) {
  const [expanded, setExpanded] = useState(false)
  const tasks = [...milestone.checklist_tasks].sort((a, b) => a.sort_order - b.sort_order)
  const completedTasks = tasks.filter((t) => t.status === 'completed').length
  const ongoingTasks = tasks.filter((t) => t.status === 'ongoing').length
  const reorderTasks = useReorderTasks()
  const deleteMilestone = useDeleteMilestone()

  const canAdd = canCreateStructure(role)
  const canRemove = canDeleteStructure(role)
  const canDrag = canReorderStructure(role)
  const canSetTargets = canSetMilestoneTargets(role)

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: milestone.id, disabled: !canDrag })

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
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.6 : 1,
        zIndex: isDragging ? 20 : undefined,
        position: isDragging ? 'relative' : undefined,
      }}
      className="overflow-hidden rounded-xl bg-surface-container inner-glow"
    >
      <div className="flex items-center">
        {canDrag && (
          <button
            {...attributes}
            {...listeners}
            className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center text-muted/50 transition-colors hover:text-primary active:cursor-grabbing"
            aria-label={`Drag to reorder ${milestone.name}`}
            title="Drag to reorder"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}

        <button
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className={`flex min-w-0 flex-1 items-center gap-3 py-4 pr-4 text-left transition-colors hover:bg-surface-input/50 ${
            canDrag ? 'pl-1' : 'pl-4'
          }`}
        >
          <ProgressRing value={milestone.progress_pct} size={36} strokeWidth={3} className="shrink-0" />

          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold text-on-surface">{milestone.name}</h3>
            <div className="mt-0.5 flex items-center gap-2 text-label text-muted">
              {blockName && <span className="truncate">{blockName.toUpperCase()}</span>}
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDot}`} />
              <span className="capitalize">{milestone.status}</span>
            </div>
          </div>

          {ongoingTasks > 0 && (
            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
              {ongoingTasks} to verify
            </span>
          )}

          <span className="hidden shrink-0 text-xs text-muted sm:block">
            {completedTasks}/{tasks.length} tasks
          </span>

          <ChevronDown
            className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      <div
        className="grid transition-[grid-template-rows] duration-200 ease-out"
        style={{ gridTemplateRows: expanded ? '1fr' : '0fr' }}
      >
        <div className="overflow-hidden">
          <div className="flex items-center gap-3 border-t border-[rgba(56,58,55,0.5)] px-4 py-3">
            <StatusBadge status={milestone.status} dot />
            <ProgressBar value={milestone.progress_pct} showLabel size="sm" className="flex-1" />
          </div>

          <div className="border-t border-[rgba(56,58,55,0.5)]">
            <MilestoneTargetDates
              milestoneId={milestone.id}
              plannedStart={milestone.planned_start}
              plannedEnd={milestone.planned_end}
              status={milestone.status}
              canEdit={canSetTargets}
            />
          </div>

          <div className="bg-surface-container-high">
            {tasks.length > 0 ? (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                  {tasks.map((task) => (
                    <TaskChecklistItem key={task.id} task={task} role={role} nameFor={nameFor} />
                  ))}
                </SortableContext>
              </DndContext>
            ) : (
              <p className="px-4 py-4 text-xs text-muted">No tasks in this milestone.</p>
            )}
          </div>

          {(canAdd || canRemove) && (
            <div className="border-t border-[rgba(56,58,55,0.5)] bg-surface-container">
              {canAdd && (
                <AddTaskForm
                  milestoneId={milestone.id}
                  nextSortOrder={
                    tasks.length > 0 ? Math.max(...tasks.map((t) => t.sort_order ?? 0)) + 1 : 0
                  }
                />
              )}
              {canRemove && tasks.length === 0 && (
                <button
                  onClick={() => deleteMilestone.mutate(milestone.id)}
                  disabled={deleteMilestone.isPending}
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-xs text-status-delayed/70 transition-colors hover:bg-error/10 hover:text-error"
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
