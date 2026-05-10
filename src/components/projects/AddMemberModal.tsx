'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useAddMember } from '@/hooks/use-team'
import { Modal } from '@/components/ui/Modal'
import { Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
  role: z.enum(['project_manager', 'site_engineer', 'site_incharge', 'supervisor']),
})
type FormValues = z.infer<typeof schema>

const ROLE_OPTIONS = [
  { value: 'project_manager', label: 'Project Manager' },
  { value: 'site_engineer', label: 'Site Engineer' },
  { value: 'site_incharge', label: 'Site Incharge' },
  { value: 'supervisor', label: 'Supervisor' },
]

interface AddMemberModalProps {
  isOpen: boolean
  onClose: () => void
  projectId: string
}

export function AddMemberModal({ isOpen, onClose, projectId }: AddMemberModalProps) {
  const addMember = useAddMember(projectId)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', role: 'supervisor' },
  })

  async function onSubmit(values: FormValues) {
    await addMember.mutateAsync({ email: values.email.trim().toLowerCase(), role: values.role })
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
      title="Add Team Member"
      description="The user must have an account. Look them up by email."
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button form="add-member-form" type="submit" size="sm" isLoading={isSubmitting}>
            Add Member
          </Button>
        </div>
      }
    >
      <form id="add-member-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Email Address"
          type="email"
          placeholder="user@example.com"
          required
          autoFocus
          error={errors.email?.message}
          {...register('email')}
        />
        <Select
          label="Role"
          options={ROLE_OPTIONS}
          error={errors.role?.message}
          {...register('role')}
        />
      </form>
    </Modal>
  )
}
