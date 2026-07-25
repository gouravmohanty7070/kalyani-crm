'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  Camera,
  ChevronRight,
  Loader2,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Avatar'
import { useUser } from '@/hooks/use-user'
import {
  useMyMemberships,
  useUpdateProfile,
  useUploadAvatar,
  useRemoveAvatar,
} from '@/hooks/use-profile'
import { PushToggle } from '@/components/pwa/PushPrompt'
import { ROLE_LABELS, ROLE_COLORS } from '@/constants/roles'
import type { UserRole } from '@/types/roles'

interface ProfileModalProps {
  isOpen: boolean
  onClose: () => void
}

export function ProfileModal({ isOpen, onClose }: ProfileModalProps) {
  const { user, profile } = useUser()
  const { data: memberships } = useMyMemberships(user?.id)
  const updateProfile = useUpdateProfile()
  const uploadAvatar = useUploadAvatar()
  const removeAvatar = useRemoveAvatar()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')

  // Re-seed the form each time the sheet opens so it always shows saved values.
  useEffect(() => {
    if (isOpen && profile) {
      setFullName(profile.full_name ?? '')
      setPhone(profile.phone ?? '')
    }
  }, [isOpen, profile])

  if (!profile || !user) return null

  const role = profile.role as UserRole
  const roleLabel = ROLE_LABELS[role] ?? profile.role
  const roleColor = ROLE_COLORS[role] ?? 'bg-surface-container-higher text-muted'

  const trimmedName = fullName.trim()
  const nameError = trimmedName.length === 0 ? 'Name is required' : undefined
  const isDirty = trimmedName !== (profile.full_name ?? '') || phone.trim() !== (profile.phone ?? '')
  const photoBusy = uploadAvatar.isPending || removeAvatar.isPending

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) {
      uploadAvatar.mutate({ file, userId: user!.id })
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleSave() {
    if (nameError) return
    updateProfile.mutate({
      userId: user!.id,
      fullName: trimmedName,
      phone: phone.trim() || null,
    })
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="My Profile"
      description="Your photo, contact details and project roles."
      size="lg"
      footer={
        <div className="flex items-center justify-between gap-3">
          <a
            href="/api/auth/signout"
            className="text-sm font-medium text-error transition-colors hover:text-error/80"
          >
            Sign Out
          </a>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              isLoading={updateProfile.isPending}
              disabled={!isDirty || !!nameError}
            >
              <Save className="h-4 w-4" />
              Save
            </Button>
          </div>
        </div>
      }
    >
      {/* Photo + identity */}
      <div className="flex items-center gap-4">
        <div className="relative">
          <Avatar name={profile.full_name} url={profile.avatar_url} size={72} highlight />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={photoBusy}
            aria-label={profile.avatar_url ? 'Change profile photo' : 'Add profile photo'}
            title={profile.avatar_url ? 'Change photo' : 'Add photo'}
            className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-surface-container-high text-primary shadow-card-lg transition-colors hover:bg-surface-input disabled:opacity-60"
          >
            {photoBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-semibold text-on-surface">
            {profile.full_name ?? 'Your Profile'}
          </h3>
          <p className="truncate text-sm text-muted">{user.email}</p>
          <span
            className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${roleColor}`}
          >
            {roleLabel}
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={photoBusy}
          className="text-xs font-medium text-primary transition-colors hover:text-primary-container disabled:opacity-60"
        >
          {profile.avatar_url ? 'Change photo' : 'Upload a photo'}
        </button>
        {profile.avatar_url && (
          <button
            onClick={() => removeAvatar.mutate(user.id)}
            disabled={photoBusy}
            className="flex items-center gap-1 text-xs font-medium text-muted transition-colors hover:text-error disabled:opacity-60"
          >
            <Trash2 className="h-3 w-3" />
            Remove
          </button>
        )}
        <span className="text-xs text-muted">JPG or PNG, up to 5 MB</span>
      </div>

      {/* No `capture` attribute so the gallery stays available on mobile. */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFile}
      />

      <div className="mt-4 rounded-lg bg-surface-container-high px-3 py-2.5">
        <PushToggle />
      </div>

      {/* Editable details */}
      <div className="mt-6 space-y-4">
        <Input
          label="Full Name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Your full name"
          leftIcon={<UserIcon className="h-4 w-4" />}
          error={fullName.length > 0 ? nameError : undefined}
          autoComplete="name"
        />
        <Input
          label="Phone"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+91 98765 43210"
          leftIcon={<Phone className="h-4 w-4" />}
          autoComplete="tel"
        />
        <Input
          label="Email"
          value={user.email ?? ''}
          disabled
          leftIcon={<Mail className="h-4 w-4" />}
          hint="Email cannot be changed"
        />
        <Input
          label="Role"
          value={roleLabel}
          disabled
          leftIcon={<ShieldCheck className="h-4 w-4" />}
          hint="Your role is managed by the project owner"
        />
      </div>

      {/* Project memberships */}
      <div className="mt-6">
        <h4 className="mb-2.5 text-label text-muted">Your Projects</h4>

        {!memberships || memberships.length === 0 ? (
          <p className="text-sm text-muted">You are not a member of any projects yet.</p>
        ) : (
          <div className="space-y-2">
            {memberships.map((m) => {
              if (!m.project) return null
              const memberRole = m.role as UserRole
              const label = ROLE_LABELS[memberRole] ?? m.role
              const color = ROLE_COLORS[memberRole] ?? 'bg-surface-container-higher text-muted'

              return (
                <Link
                  key={m.id}
                  href={`/projects/${m.project.id}`}
                  onClick={onClose}
                  className="flex items-center justify-between gap-3 rounded-lg bg-surface-container-high p-3 transition-colors hover:bg-surface-input"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-on-surface">{m.project.name}</p>
                    <p className="text-xs capitalize text-muted">
                      {m.project.status.replace('_', ' ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${color}`}>
                      {label}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted" />
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </Modal>
  )
}
