'use client'

import toast from 'react-hot-toast'
import { useDeleteProject } from '@/hooks/use-projects'
import { ConfirmModal } from '@/components/ui/Modal'

interface DeleteProjectDialogProps {
  isOpen: boolean
  onClose: () => void
  projectId: string
  projectName: string
}

export function DeleteProjectDialog({
  isOpen,
  onClose,
  projectId,
  projectName,
}: DeleteProjectDialogProps) {
  const deleteProject = useDeleteProject()

  async function handleConfirm() {
    try {
      await deleteProject.mutateAsync(projectId)
      toast.success('Project deleted')
      // Hard navigate away — the project no longer exists
      window.location.href = '/projects'
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete project')
    }
  }

  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      title={`Delete "${projectName}"?`}
      description="This will permanently delete the project along with all its blocks, milestones, and tasks. This action cannot be undone."
      confirmLabel="Delete Project"
      cancelLabel="Cancel"
      isLoading={deleteProject.isPending}
      variant="danger"
    />
  )
}
