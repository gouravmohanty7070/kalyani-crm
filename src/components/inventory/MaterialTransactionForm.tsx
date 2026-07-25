'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertTriangle } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useLogTransaction, type MaterialRow, type TransactionType } from '@/hooks/use-inventory'

const schema = z
  .object({
    material_id: z.string().uuid('Select a material'),
    type: z.enum(['received', 'issued', 'returned', 'adjusted']),
    quantity: z.coerce.number().positive('Quantity must be positive'),
    block_id: z.string().optional(),
    milestone_id: z.string().optional(),
    notes: z.string().optional(),
  })
  .superRefine((values, ctx) => {
    // Issued material always leaves the store for somewhere — record where.
    if (values.type === 'issued' && !values.block_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['block_id'],
        message: 'Select the block this material is being issued to',
      })
    }
  })

type FormValues = z.infer<typeof schema>

const TX_TYPES: { value: TransactionType; label: string }[] = [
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
  defaultType?: TransactionType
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
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: defaultType,
      quantity: undefined,
      material_id: '',
      block_id: '',
      milestone_id: '',
      notes: '',
    },
  })

  const selectedType = watch('type')
  const selectedBlockId = watch('block_id')
  const selectedMilestoneId = watch('milestone_id')
  const selectedBlock = blocks.find((b) => b.id === selectedBlockId)
  const milestoneOptions = selectedBlock?.milestones ?? []
  const isIssued = selectedType === 'issued'

  // Re-arm the form each time the modal opens so the caller's Receive/Issue
  // shortcut is respected.
  useEffect(() => {
    if (!isOpen) return
    reset({
      type: defaultType,
      quantity: undefined,
      material_id: '',
      block_id: '',
      milestone_id: '',
      notes: '',
    })
  }, [isOpen, defaultType, reset])

  // A milestone from a previously selected block would point at the wrong place.
  useEffect(() => {
    setValue('milestone_id', '')
  }, [selectedBlockId, setValue])

  useEffect(() => {
    if (selectedType !== 'issued') clearErrors('block_id')
  }, [selectedType, clearErrors])

  const milestonePlaceholder = !selectedBlockId
    ? 'Select a block first'
    : milestoneOptions.length === 0
      ? 'No milestones in this block'
      : '— None —'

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
      description="Record what moved, and which block and milestone it moved to."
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

        <div className="space-y-4 rounded-xl bg-surface-container-high p-4">
          <p className="text-label font-semibold uppercase text-primary">
            {isIssued ? 'Issued to' : 'Destination (optional)'}
          </p>
          <Select
            label={isIssued ? 'Block' : 'Block (optional)'}
            options={[
              { value: '', label: '— None —' },
              ...blocks.map((b) => ({ value: b.id, label: b.name })),
            ]}
            error={errors.block_id?.message}
            required={isIssued}
            {...register('block_id')}
          />
          <Select
            label={isIssued ? 'Milestone (recommended)' : 'Milestone (optional)'}
            options={[
              { value: '', label: milestonePlaceholder },
              ...milestoneOptions.map((m) => ({ value: m.id, label: m.name })),
            ]}
            error={errors.milestone_id?.message}
            disabled={milestoneOptions.length === 0}
            {...register('milestone_id')}
          />
          {isIssued && selectedBlockId && milestoneOptions.length > 0 && !selectedMilestoneId && (
            <p className="flex items-start gap-1.5 text-xs text-status-delayed">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Pick a milestone so consumption can be traced to the work it paid for.
            </p>
          )}
        </div>

        <Textarea label="Notes" placeholder="Optional notes..." rows={2} {...register('notes')} />
      </form>
    </Modal>
  )
}
