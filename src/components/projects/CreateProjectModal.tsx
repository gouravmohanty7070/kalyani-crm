'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createProjectSchema, type CreateProjectInput } from '@/lib/validations/project'
import { useCreateProject } from '@/hooks/use-projects'
import { useUser } from '@/hooks/use-user'
import { Modal } from '@/components/ui/Modal'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

interface CreateProjectModalProps {
  isOpen: boolean
  onClose: () => void
}

const STATUS_OPTIONS = [
  { value: 'planning', label: 'Planning' },
  { value: 'active', label: 'Active' },
  { value: 'on_hold', label: 'On Hold' },
]

export function CreateProjectModal({ isOpen, onClose }: CreateProjectModalProps) {
  const { profile } = useUser()
  const createProject = useCreateProject()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectInput>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { status: 'planning' },
  })

  async function onSubmit(values: CreateProjectInput) {
    if (!profile) return

    await createProject.mutateAsync({
      ...values,
      created_by: profile.id,
    })

    reset()
    onClose()
  }

  function handleClose() {
    reset()
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="New Project"
      description="Add a new construction project"
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            form="create-project-form"
            type="submit"
            size="sm"
            isLoading={isSubmitting}
          >
            Create Project
          </Button>
        </div>
      }
    >
      <form id="create-project-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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

        {createProject.error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {createProject.error.message}
          </div>
        )}
      </form>
    </Modal>
  )
}
