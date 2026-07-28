'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useCreateMilestone } from '@/hooks/use-milestones'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

const schema = z
  .object({
    name: z.string().min(1, 'Name is required').max(100),
    planned_start: z.string().optional().or(z.literal('')),
    planned_end: z.string().optional().or(z.literal('')),
  })
  .refine((v) => !v.planned_start || !v.planned_end || v.planned_end >= v.planned_start, {
    message: 'Target end cannot be before target start',
    path: ['planned_end'],
  })
type FormValues = z.infer<typeof schema>

interface AddMilestoneModalProps {
  isOpen: boolean
  onClose: () => void
  blockId: string
  nextSortOrder: number
}

export function AddMilestoneModal({
  isOpen,
  onClose,
  blockId,
  nextSortOrder,
}: AddMilestoneModalProps) {
  const createMilestone = useCreateMilestone()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', planned_start: '', planned_end: '' },
  })

  async function onSubmit(values: FormValues) {
    await createMilestone.mutateAsync({
      blockId,
      name: values.name,
      sortOrder: nextSortOrder,
      plannedStart: values.planned_start,
      plannedEnd: values.planned_end,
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
      title="Add Milestone"
      description="Create a new milestone in this block"
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button form="add-milestone-form" type="submit" size="sm" isLoading={isSubmitting}>
            Add Milestone
          </Button>
        </div>
      }
    >
      <form id="add-milestone-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Milestone Name"
          placeholder="e.g., Electrical Wiring"
          required
          autoFocus
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Target Start"
            type="date"
            error={errors.planned_start?.message}
            {...register('planned_start')}
          />
          <Input
            label="Target End"
            type="date"
            error={errors.planned_end?.message}
            {...register('planned_end')}
          />
        </div>
        <p className="text-xs text-muted">
          Target dates are optional, but they are what the Analytics page uses to flag delays.
        </p>
      </form>
    </Modal>
  )
}
