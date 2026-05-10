'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Trash2, Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EditProjectModal, type ProjectForEdit } from './EditProjectModal'
import { DeleteProjectDialog } from './DeleteProjectDialog'
import { AddBlockModal } from './AddBlockModal'

interface ProjectActionsProps {
  project: ProjectForEdit
  /** The current user's role in THIS project (from project_members), or null if not a member */
  userProjectRole: string | null
  blockCount: number
}

export function ProjectActions({ project, userProjectRole, blockCount }: ProjectActionsProps) {
  const router = useRouter()
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [addBlockOpen, setAddBlockOpen] = useState(false)

  const canEdit =
    userProjectRole === 'owner' || userProjectRole === 'project_manager'
  const canDelete = userProjectRole === 'owner'

  if (!canEdit && !canDelete) return null

  return (
    <>
      <div className="flex items-center gap-2">
        {canEdit && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAddBlockOpen(true)}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Add Block</span>
          </Button>
        )}
        {canEdit && (
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setEditOpen(true)}
            aria-label="Edit project"
          >
            <Pencil className="h-4 w-4" />
          </Button>
        )}
        {canDelete && (
          <Button
            variant="danger-ghost"
            size="icon-sm"
            onClick={() => setDeleteOpen(true)}
            aria-label="Delete project"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>

      <EditProjectModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        project={project}
        onSuccess={() => router.refresh()}
      />
      <DeleteProjectDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        projectId={project.id}
        projectName={project.name}
      />
      <AddBlockModal
        isOpen={addBlockOpen}
        onClose={() => setAddBlockOpen(false)}
        projectId={project.id}
        nextSortOrder={blockCount}
      />
    </>
  )
}
