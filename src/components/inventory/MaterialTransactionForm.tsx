'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useLogTransaction, type MaterialRow } from '@/hooks/use-inventory'

const schema = z.object({
  material_id: z.string().uuid('Select a material'),
  type: z.enum(['received', 'issued', 'returned', 'adjusted']),
  quantity: z.coerce.number().positive('Quantity must be positive'),
  block_id: z.string().optional(),
  milestone_id: z.string().optional(),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

const TX_TYPES = [
  { value: 'received', label: 'Received' },
  { value: 'issued', label: 'Issued' },
  { value: 'returned', label: 'Returned' },
  { value: 'adjusted', label: 'Adjusted' },
]

interface MaterialTransactionFormProps {
  isOpen: boolean
  onClose: () => void
  projectId: string
  userId: string
  materials: MaterialRow[]
  blocks: { id: string; name: string; milestones: { id: string; name: string }[] }[]
  /** Pre-select the transaction type */
  defaultType?: 'received' | 'issued' | 'returned' | 'adjusted'
}

export function MaterialTransactionForm({
  isOpen,
  onClose,
  projectId,
  userId,
  materials,
  blocks,
  defaultType = 'received',
}: MaterialTransactionFormProps) {
  const logTx = useLogTransaction(projectId)

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { type: defaultType, quantity: undefined, material_id: '', notes: '' },
  })

  const selectedBlockId = watch('block_id')
  const selectedBlock = blocks.find((b) => b.id === selectedBlockId)
  const milestoneOptions = selectedBlock?.milestones ?? []

  async function onSubmit(values: FormValues) {
    await logTx.mutateAsync({
      material_id: values.material_id,
      type: values.type,
      quantity: values.quantity,
      block_id: values.block_id || null,
      milestone_id: values.milestone_id || null,
      notes: values.notes,
      logged_by: userId,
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
      title="Log Material Transaction"
      size="md"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button form="tx-form" type="submit" size="sm" isLoading={isSubmitting}>
            Log Transaction
          </Button>
        </div>
      }
    >
      <form id="tx-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Select
          label="Transaction Type"
          options={TX_TYPES}
          error={errors.type?.message}
          {...register('type')}
        />
        <Select
          label="Material"
          options={[
            { value: '', label: '— Select material —' },
            ...materials.map((m) => ({ value: m.id, label: `${m.name} (${m.unit})` })),
          ]}
          error={errors.material_id?.message}
          required
          {...register('material_id')}
        />
        <Input
          label="Quantity"
          type="number"
          step="0.01"
          min={0}
          error={errors.quantity?.message}
          required
          {...register('quantity')}
        />
        <Select
          label="Block (optional)"
          options={[
            { value: '', label: '— None —' },
            ...blocks.map((b) => ({ value: b.id, label: b.name })),
          ]}
          {...register('block_id')}
        />
        {milestoneOptions.length > 0 && (
          <Select
            label="Milestone (optional)"
            options={[
              { value: '', label: '— None —' },
              ...milestoneOptions.map((m) => ({ value: m.id, label: m.name })),
            ]}
            {...register('milestone_id')}
          />
        )}
        <Textarea
          label="Notes"
          placeholder="Optional notes..."
          rows={2}
          {...register('notes')}
        />
      </form>
    </Modal>
  )
}
