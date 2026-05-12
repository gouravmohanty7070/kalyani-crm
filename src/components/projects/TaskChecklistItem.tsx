'use client'

import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Pencil, Trash2, Check, Circle, Loader2, Camera } from 'lucide-react'
import { useUpdateTaskStatus, useUpdateTask, useDeleteTask } from '@/hooks/use-tasks'
import { useTaskPhotos } from '@/hooks/use-task-photos'
import { Button } from '@/components/ui/Button'
import { TaskPhotoUpload } from './TaskPhotoUpload'
import { TaskPhotoGallery } from './TaskPhotoGallery'
import type { TaskRow } from '@/hooks/use-blocks'

type TaskStatus = 'pending' | 'ongoing' | 'completed'

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  pending: 'ongoing',
  ongoing: 'completed',
  completed: 'pending',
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
  const { data: photos } = useTaskPhotos(task.id)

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

  function handleStatusCycle() {
    updateStatus.mutate({ taskId: task.id, status: NEXT_STATUS[task.status as TaskStatus] })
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

  const photoCount = photos?.length ?? 0

  if (isEditing) {
    return (
      <div ref={setNodeRef} style={style} className="flex flex-col gap-2 border-b border-[rgba(56,58,55,0.5)] px-4 py-3">
        <input
          autoFocus
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          aria-label="Task title"
          className="w-full rounded-lg bg-surface-container px-3 py-1.5 text-sm ring-2 ring-primary/40 focus:outline-none"
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSaveEdit()
            if (e.key === 'Escape') setIsEditing(false)
          }}
        />
        <input
          value={editDesc}
          onChange={(e) => setEditDesc(e.target.value)}
          placeholder="Description (optional)"
          aria-label="Task description"
          className="w-full rounded-lg bg-surface-container px-3 py-1.5 text-sm text-muted focus:outline-none focus:ring-2 focus:ring-primary/40"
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
      className="group border-b border-[rgba(56,58,55,0.3)] px-4 py-2.5 text-sm"
    >
      <div className="flex items-center gap-2.5">
        {/* Drag handle */}
        {canEdit && (
          <button
            {...attributes}
            {...listeners}
            className="cursor-grab touch-none text-text-muted/30 opacity-0 transition-opacity group-hover:opacity-100"
            aria-label="Drag to reorder"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}

        {/* Status indicator */}
        <button
          onClick={handleStatusCycle}
          disabled={updateStatus.isPending}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-all"
          aria-label={`Mark as ${NEXT_STATUS[task.status as TaskStatus]}`}
        >
          {task.status === 'completed' ? (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-status-completed">
              <Check className="h-3 w-3 text-background" strokeWidth={3} />
            </span>
          ) : task.status === 'ongoing' ? (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary">
              <Loader2 className="h-3 w-3 text-background" />
            </span>
          ) : (
            <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-surface-container-higher hover:border-primary">
              <Circle className="h-0 w-0" />
            </span>
          )}
        </button>

        {/* Title + description */}
        <div className="min-w-0 flex-1">
          <span
            className={
              task.status === 'completed'
                ? 'text-text-muted line-through'
                : 'text-on-surface'
            }
          >
            {task.title}
          </span>
          {task.description && (
            <p className="mt-0.5 truncate text-xs text-text-muted">{task.description}</p>
          )}
        </div>

        {/* Photo count badge */}
        {photoCount > 0 && (
          <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-surface-input px-1.5 py-0.5 text-[10px] font-medium text-muted">
            <Camera className="h-2.5 w-2.5" />
            {photoCount}
          </span>
        )}

        {/* Ongoing badge */}
        {task.status === 'ongoing' && (
          <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
            In Progress
          </span>
        )}

        {/* Actions */}
        {canEdit && (
          <div className="flex shrink-0 items-center gap-1 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
            <TaskPhotoUpload taskId={task.id} />
            <button
              onClick={() => { setEditTitle(task.title); setEditDesc(task.description ?? ''); setIsEditing(true) }}
              className="rounded p-1 text-text-muted transition-colors hover:bg-surface-input hover:text-on-surface"
              aria-label="Edit task"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={handleDelete}
              disabled={deleteTask.isPending}
              className="rounded p-1 text-text-muted transition-colors hover:bg-error/10 hover:text-error"
              aria-label="Delete task"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Photo thumbnails */}
      <TaskPhotoGallery taskId={task.id} canEdit={canEdit} />
    </div>
  )
}
