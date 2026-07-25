'use client'

import { useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, Pencil, Trash2, Check, Loader2, Camera, ShieldCheck } from 'lucide-react'
import { format } from 'date-fns'
import { useUpdateTaskStatus, useUpdateTask, useDeleteTask } from '@/hooks/use-tasks'
import { useTaskPhotos } from '@/hooks/use-task-photos'
import { Button } from '@/components/ui/Button'
import { TaskPhotoUpload } from './TaskPhotoUpload'
import { TaskPhotoGallery } from './TaskPhotoGallery'
import {
  canDeleteStructure,
  canEditStructure,
  canMarkTaskInProgress,
  canReorderStructure,
  canUploadPhoto,
  canVerifyTask,
} from '@/utils/permissions'
import type { UserRole } from '@/types/roles'
import type { TaskRow } from '@/hooks/use-blocks'

interface TaskChecklistItemProps {
  task: TaskRow
  role: UserRole | null
  /** Resolves a profile id to a display name. */
  nameFor?: (userId: string | null) => string | null
}

export function TaskChecklistItem({ task, role, nameFor }: TaskChecklistItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(task.title)
  const [editDesc, setEditDesc] = useState(task.description ?? '')

  const updateStatus = useUpdateTaskStatus()
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()
  const { data: photos } = useTaskPhotos(task.id)

  const canMark = canMarkTaskInProgress(role)
  const canSignOff = canVerifyTask(role)
  const canRename = canEditStructure(role)
  const canRemove = canDeleteStructure(role)
  const canAddPhoto = canUploadPhoto(role)

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !canReorderStructure(role),
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  /**
   * Two-step sign-off:
   *   pending  -> ongoing    anyone on site (supervisor included)
   *   ongoing  -> completed  site incharge and above only
   *   completed-> ongoing    site incharge and above only (reopen)
   */
  function handleStatusTap() {
    if (task.status === 'pending') {
      if (!canMark) return
      updateStatus.mutate({ taskId: task.id, status: 'ongoing' })
      return
    }

    if (task.status === 'ongoing') {
      if (!canSignOff) return
      updateStatus.mutate({ taskId: task.id, status: 'completed' })
      return
    }

    if (!canSignOff) return
    updateStatus.mutate({ taskId: task.id, status: 'ongoing' })
  }

  const statusActionLabel =
    task.status === 'pending'
      ? canMark
        ? 'Mark in progress'
        : 'Not started'
      : task.status === 'ongoing'
        ? canSignOff
          ? 'Verify and complete'
          : 'In progress — awaiting site incharge verification'
        : canSignOff
          ? 'Reopen task'
          : 'Completed'

  const statusInteractive =
    (task.status === 'pending' && canMark) || (task.status !== 'pending' && canSignOff)

  const markedName = nameFor?.(task.marked_by)
  const verifiedName = nameFor?.(task.verified_by)
  const photoCount = photos?.length ?? 0

  if (isEditing) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="flex flex-col gap-2 border-b border-[rgba(56,58,55,0.5)] px-4 py-3"
      >
        <input
          autoFocus
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          aria-label="Task title"
          className="w-full rounded-lg bg-surface-container px-3 py-1.5 text-sm text-on-surface ring-2 ring-primary/40 focus:outline-none"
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

  function handleSaveEdit() {
    if (!editTitle.trim()) return
    updateTask.mutate(
      { taskId: task.id, title: editTitle.trim(), description: editDesc.trim() || undefined },
      { onSuccess: () => setIsEditing(false) },
    )
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group border-b border-[rgba(56,58,55,0.3)] px-4 py-2.5 text-sm"
    >
      <div className="flex items-center gap-2.5">
        {canReorderStructure(role) && (
          <button
            {...attributes}
            {...listeners}
            className="cursor-grab touch-none text-muted/40 transition-colors hover:text-muted sm:opacity-0 sm:group-hover:opacity-100"
            aria-label="Drag to reorder task"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}

        <button
          onClick={handleStatusTap}
          disabled={updateStatus.isPending || !statusInteractive}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all disabled:cursor-default"
          aria-label={statusActionLabel}
          title={statusActionLabel}
        >
          {task.status === 'completed' ? (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-status-completed">
              <Check className="h-3 w-3 text-background" strokeWidth={3} />
            </span>
          ) : task.status === 'ongoing' ? (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary">
              <Loader2 className="h-3 w-3 animate-spin text-background" />
            </span>
          ) : (
            <span className="h-5 w-5 rounded-full border-2 border-surface-container-higher transition-colors hover:border-primary" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <span className={task.status === 'completed' ? 'text-muted line-through' : 'text-on-surface'}>
            {task.title}
          </span>
          {task.description && (
            <p className="mt-0.5 truncate text-xs text-muted">{task.description}</p>
          )}
        </div>

        {photoCount > 0 && (
          <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-surface-input px-1.5 py-0.5 text-[10px] font-medium text-muted">
            <Camera className="h-2.5 w-2.5" />
            {photoCount}
          </span>
        )}

        {task.status === 'ongoing' && (
          <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
            {canSignOff ? 'Verify' : 'In Progress'}
          </span>
        )}

        <div className="flex shrink-0 items-center gap-1">
          {canAddPhoto && <TaskPhotoUpload taskId={task.id} />}
          {canRename && (
            <button
              onClick={() => {
                setEditTitle(task.title)
                setEditDesc(task.description ?? '')
                setIsEditing(true)
              }}
              className="rounded p-1.5 text-muted transition-colors hover:bg-surface-input hover:text-on-surface"
              aria-label="Edit task"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          {canRemove && (
            <button
              onClick={() => deleteTask.mutate(task.id)}
              disabled={deleteTask.isPending}
              className="rounded p-1.5 text-muted transition-colors hover:bg-error/10 hover:text-error"
              aria-label="Delete task"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Sign-off trail: who reported the work and who verified it. */}
      {(task.marked_at || task.verified_at) && (
        <div className="ml-8 mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted">
          {task.marked_at && (
            <span>
              Marked{markedName ? ` by ${markedName}` : ''} · {format(new Date(task.marked_at), 'd MMM, h:mm a')}
            </span>
          )}
          {task.verified_at && (
            <span className="flex items-center gap-1 text-status-completed">
              <ShieldCheck className="h-3 w-3" />
              Verified{verifiedName ? ` by ${verifiedName}` : ''} ·{' '}
              {format(new Date(task.verified_at), 'd MMM, h:mm a')}
            </span>
          )}
        </div>
      )}

      <TaskPhotoGallery taskId={task.id} />
    </div>
  )
}
