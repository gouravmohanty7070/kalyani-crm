'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useCreatePurchaseRequest, type MaterialRow } from '@/hooks/use-inventory'

const schema = z.object({
  material_id: z.string().uuid('Select a material'),
  quantity: z.coerce.number().positive('Quantity must be positive'),
  urgency: z.enum(['low', 'medium', 'high']),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

const URGENCY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

interface PurchaseRequestFormProps {
  isOpen: boolean
  onClose: () => void
  projectId: string
  userId: string
  materials: MaterialRow[]
}

export function PurchaseRequestForm({
  isOpen,
  onClose,
  projectId,
  userId,
  materials,
}: PurchaseRequestFormProps) {
  const createRequest = useCreatePurchaseRequest(projectId)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { urgency: 'medium', quantity: undefined, material_id: '', notes: '' },
  })

  async function onSubmit(values: FormValues) {
    await createRequest.mutateAsync({
      material_id: values.material_id,
      quantity: values.quantity,
      urgency: values.urgency,
      notes: values.notes,
      requested_by: userId,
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
      title="Purchase Request"
      description="Request materials to be purchased for this project."
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button form="pr-form" type="submit" size="sm" isLoading={isSubmitting}>
            Submit Request
          </Button>
        </div>
      }
    >
      <form id="pr-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
          label="Urgency"
          options={URGENCY_OPTIONS}
          error={errors.urgency?.message}
          {...register('urgency')}
        />
        <Textarea
          label="Notes"
          placeholder="Why is this needed?"
          rows={2}
          {...register('notes')}
        />
      </form>
    </Modal>
  )
}
