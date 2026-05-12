'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useCreateTask } from '@/hooks/use-tasks'
import { Button } from '@/components/ui/Button'

interface AddTaskFormProps {
  milestoneId: string
  nextSortOrder: number
}

export function AddTaskForm({ milestoneId, nextSortOrder }: AddTaskFormProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [title, setTitle] = useState('')
  const createTask = useCreateTask()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return

    createTask.mutate(
      { milestoneId, title: title.trim(), sortOrder: nextSortOrder },
      {
        onSuccess: () => {
          setTitle('')
        },
      },
    )
  }

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="flex w-full items-center gap-2 px-4 py-2.5 text-xs text-text-muted transition-colors hover:bg-surface-input/50 hover:text-primary"
      >
        <Plus className="h-3.5 w-3.5" />
        Add task
      </button>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 px-4 py-2.5">
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Task title…"
        aria-label="Task title"
        className="min-w-0 flex-1 rounded-lg bg-surface-input px-3 py-1.5 text-sm text-on-surface placeholder:text-text-muted focus:bg-surface-container focus:outline-none focus:ring-2 focus:ring-primary/40"
        onKeyDown={(e) => {
          if (e.key === 'Escape') { setIsOpen(false); setTitle('') }
        }}
      />
      <Button type="submit" size="sm" isLoading={createTask.isPending} disabled={!title.trim()}>
        Add
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => { setIsOpen(false); setTitle('') }}>
        Cancel
      </Button>
    </form>
  )
}
