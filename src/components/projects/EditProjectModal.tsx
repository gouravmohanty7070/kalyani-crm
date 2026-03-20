'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import toast from 'react-hot-toast'
import { createProjectSchema, type CreateProjectInput } from '@/lib/validations/project'
import { useUpdateProject } from '@/hooks/use-projects'
import { Modal } from '@/components/ui/Modal'
import { Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

export interface ProjectForEdit {
  id: string
  name: string
  location: string | null
  client_name: string | null
  start_date: string | null
  expected_end_date: string | null
  budget: number | null
  status: 'planning' | 'active' | 'on_hold' | 'completed'
}

interface EditProjectModalProps {
  isOpen: boolean
  onClose: () => void
  project: ProjectForEdit
  onSuccess?: () => void
}

const STATUS_OPTIONS = [
  { value: 'planning', label: 'Planning' },
  { value: 'active', label: 'Active' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
]

export function EditProjectModal({ isOpen, onClose, project, onSuccess }: EditProjectModalProps) {
  const updateProject = useUpdateProject()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectInput>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      name: project.name,
      location: project.location ?? '',
      client_name: project.client_name ?? '',
      start_date: project.start_date ?? '',
      expected_end_date: project.expected_end_date ?? '',
      budget: project.budget ?? undefined,
      status: project.status,
    },
  })

  // Re-populate if project changes (e.g. after external update)
  useEffect(() => {
    reset({
      name: project.name,
      location: project.location ?? '',
      client_name: project.client_name ?? '',
      start_date: project.start_date ?? '',
      expected_end_date: project.expected_end_date ?? '',
      budget: project.budget ?? undefined,
      status: project.status,
    })
  }, [project, reset])

  async function onSubmit(values: CreateProjectInput) {
    try {
      await updateProject.mutateAsync({ id: project.id, ...values })
      toast.success('Project updated!')
      onSuccess?.()
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update project')
    }
  }

  function handleClose() {
    reset()
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Edit Project"
      description="Update project details"
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button form="edit-project-form" type="submit" size="sm" isLoading={isSubmitting}>
            Save Changes
          </Button>
        </div>
      }
    >
      <form id="edit-project-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Project Name"
          placeholder="e.g., Kalyani Heights Phase 1"
          required
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Location"
            placeholder="e.g., Hyderabad"
            error={errors.location?.message}
            {...register('location')}
          />
          <Input
            label="Client Name"
            placeholder="e.g., Sharma Group"
            error={errors.client_name?.message}
            {...register('client_name')}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Start Date"
            type="date"
            error={errors.start_date?.message}
            {...register('start_date')}
          />
          <Input
            label="Expected End Date"
            type="date"
            error={errors.expected_end_date?.message}
            {...register('expected_end_date')}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Budget (₹)"
            type="number"
            placeholder="0"
            error={errors.budget?.message}
            {...register('budget')}
          />
          <Select
            label="Status"
            options={STATUS_OPTIONS}
            error={errors.status?.message}
            {...register('status')}
          />
        </div>
      </form>
    </Modal>
  )
}
