'use client'

import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Pencil, Trash2, Check, Circle, Loader2 } from 'lucide-react'
import { useUpdateTaskStatus, useUpdateTask, useDeleteTask } from '@/hooks/use-tasks'
import { Button } from '@/components/ui/Button'
import type { TaskRow } from '@/hooks/use-blocks'

const NEXT_STATUS: Record<string, string> = {
  pending: 'ongoing',
  ongoing: 'completed',
  completed: 'pending',
}

const STATUS_STYLES: Record<string, { ring: string; bg: string; icon: React.ReactNode }> = {
  pending: {
    ring: 'border-stone-300',
    bg: 'bg-white',
    icon: <Circle className="h-3.5 w-3.5 text-stone-300" />,
  },
  ongoing: {
    ring: 'border-blue-400',
    bg: 'bg-blue-50',
    icon: <Loader2 className="h-3.5 w-3.5 text-blue-500" />,
  },
  completed: {
    ring: 'border-green-400',
    bg: 'bg-green-50',
    icon: <Check className="h-3.5 w-3.5 text-green-600" />,
  },
}

interface TaskChecklistItemProps {
  task: TaskRow
  canEdit: boolean
}

export function TaskChecklistItem({ task, canEdit }: TaskChecklistItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(task.title)
  const [editDesc, setEditDesc] = useState(task.description ?? '')

  const updateStatus = useUpdateTaskStatus()
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, disabled: !canEdit })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  const { ring, bg, icon } = STATUS_STYLES[task.status] ?? STATUS_STYLES.pending

  function handleStatusCycle() {
    updateStatus.mutate({ taskId: task.id, status: NEXT_STATUS[task.status] })
  }

  function handleSaveEdit() {
    if (!editTitle.trim()) return
    updateTask.mutate(
      { taskId: task.id, title: editTitle.trim(), description: editDesc.trim() || undefined },
      { onSuccess: () => setIsEditing(false) },
    )
  }

  function handleDelete() {
    deleteTask.mutate(task.id)
  }

  if (isEditing) {
    return (
      <div ref={setNodeRef} style={style} className="flex flex-col gap-2 border-b border-stone-50 px-4 py-3">
        <input
          autoFocus
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500/30"
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSaveEdit()
            if (e.key === 'Escape') setIsEditing(false)
          }}
        />
        <input
          value={editDesc}
          onChange={(e) => setEditDesc(e.target.value)}
          placeholder="Description (optional)"
          className="w-full rounded border border-stone-300 px-2 py-1.5 text-sm text-stone-500 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500/30"
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSaveEdit()
            if (e.key === 'Escape') setIsEditing(false)
          }}
        />
        <div className="flex gap-2">
          <Button size="sm" onClick={handleSaveEdit} isLoading={updateTask.isPending}>
            Save
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setIsEditing(false)}>
            Cancel
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group flex items-center gap-2 border-b border-stone-50 px-4 py-2.5 text-sm"
    >
      {/* Drag handle */}
      {canEdit && (
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab touch-none text-stone-300 opacity-0 transition-opacity group-hover:opacity-100"
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      )}

      {/* Status indicator — click to cycle */}
      <button
        onClick={handleStatusCycle}
        disabled={updateStatus.isPending}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${ring} ${bg} transition-colors hover:border-brand-400`}
        aria-label={`Mark as ${NEXT_STATUS[task.status]}`}
      >
        {icon}
      </button>

      {/* Title + description */}
      <div className="min-w-0 flex-1">
        <span
          className={
            task.status === 'completed'
              ? 'text-stone-400 line-through'
              : 'text-stone-700'
          }
        >
          {task.title}
        </span>
        {task.description && (
          <p className="mt-0.5 truncate text-xs text-stone-400">{task.description}</p>
        )}
      </div>

      {/* Status badge for ongoing */}
      {task.status === 'ongoing' && (
        <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-medium text-blue-600">
          In Progress
        </span>
      )}

      {/* Actions */}
      {canEdit && (
        <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            onClick={() => { setEditTitle(task.title); setEditDesc(task.description ?? ''); setIsEditing(true) }}
            className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
            aria-label="Edit task"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={handleDelete}
            disabled={deleteTask.isPending}
            className="rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-500"
            aria-label="Delete task"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  )
}
