'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

const addBlockSchema = z.object({
  name: z.string().min(1, 'Block name is required').max(50),
})
type AddBlockInput = z.infer<typeof addBlockSchema>

interface AddBlockModalProps {
  isOpen: boolean
  onClose: () => void
  projectId: string
  nextSortOrder: number
}

export function AddBlockModal({ isOpen, onClose, projectId, nextSortOrder }: AddBlockModalProps) {
  const router = useRouter()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddBlockInput>({
    resolver: zodResolver(addBlockSchema),
    defaultValues: { name: '' },
  })

  async function onSubmit(values: AddBlockInput) {
    const supabase = createClient()
    // @ts-expect-error — create_block_with_defaults is a custom RPC not in generated types
    const { error } = await supabase.rpc('create_block_with_defaults', {
      p_project_id: projectId,
      p_block_name: values.name,
      p_sort_order: nextSortOrder,
    })

    if (error) {
      toast.error(error.message ?? 'Failed to add block')
      return
    }

    toast.success(`${values.name} added with default milestones!`)
    reset()
    onClose()
    // Re-run the server component to pick up the new block
    router.refresh()
  }

  function handleClose() {
    reset()
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Add Block"
      description="A new block will be created with all standard milestones and tasks pre-populated."
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button form="add-block-form" type="submit" size="sm" isLoading={isSubmitting}>
            Add Block
          </Button>
        </div>
      }
    >
      <form id="add-block-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Block Name"
          placeholder="e.g., Block A"
          required
          error={errors.name?.message}
          autoFocus
          {...register('name')}
        />
        <p className="text-xs text-text-muted">
          6 milestones (Foundation → Pre-Plaster) and ~40 checklist tasks will be added automatically.
        </p>
      </form>
    </Modal>
  )
}
