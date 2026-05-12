'use client'

import { useState } from 'react'
import { User, Briefcase, Save, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'
import { Topbar } from '@/components/layout/Topbar'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useUser } from '@/hooks/use-user'
import { useAuthStore } from '@/store/auth.store'
import { createClient } from '@/lib/supabase/client'
import { ROLE_LABELS, ROLE_COLORS } from '@/constants/roles'
import type { UserRole } from '@/types/roles'
import { useQuery } from '@tanstack/react-query'

export default function SettingsPage() {
  const { user, profile, isLoading } = useUser()
  const setProfile = useAuthStore((s) => s.setProfile)
  const [saving, setSaving] = useState(false)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [initialized, setInitialized] = useState(false)

  if (profile && !initialized) {
    setFullName(profile.full_name ?? '')
    setPhone(profile.phone ?? '')
    setInitialized(true)
  }

  const supabase = createClient()

  const { data: memberships } = useQuery({
    queryKey: ['my-projects', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('project_members')
        .select('id, role, project:projects(id, name, status)')
        .eq('user_id', user!.id)

      if (error) throw new Error(error.message)
      return (data ?? []) as {
        id: string
        role: string
        project: { id: string; name: string; status: string } | null
      }[]
    },
    enabled: !!user?.id,
  })

  async function handleSave() {
    if (!profile) return
    setSaving(true)

    const { data, error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim(), phone: phone.trim() || null })
      .eq('id', profile.id)
      .select()
      .single()

    setSaving(false)

    if (error) {
      toast.error('Failed to update profile')
      return
    }

    setProfile(data)
    toast.success('Profile updated')
  }

  if (isLoading) {
    return (
      <>
        <Topbar title="Settings" />
        <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </>
    )
  }

  if (!profile) {
    return (
      <>
        <Topbar title="Settings" />
        <div className="flex h-[calc(100vh-4rem)] items-center justify-center px-4">
          <p className="text-sm text-text-muted">Unable to load your profile.</p>
        </div>
      </>
    )
  }

  const role = profile.role as UserRole
  const roleLabel = ROLE_LABELS[role] ?? role
  const roleColor = ROLE_COLORS[role] ?? 'bg-surface-container-higher text-muted'

  return (
    <>
      <Topbar title="Settings" />
      <div className="mx-auto max-w-2xl px-4 py-6 lg:px-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-[1.75rem] font-headline font-semibold text-on-surface">Settings</h1>
          <p className="mt-1 text-sm text-muted">Manage your profile and account preferences.</p>
        </div>

        {/* Profile section */}
        <div className="mb-6 rounded-xl bg-surface-container p-6 inner-glow">
          <h2 className="mb-5 text-label text-text-muted">Profile</h2>

          {/* Avatar + identity */}
          <div className="mb-6 flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-xl font-bold text-on-surface">
              {(profile.full_name ?? 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-semibold text-on-surface">
                {profile.full_name ?? 'Your Profile'}
              </h3>
              <div className="mt-0.5 flex items-center gap-2">
                <span className="text-sm text-muted">{user?.email}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${roleColor}`}>
                  {roleLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <Input
              label="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              leftIcon={<User className="h-4 w-4" />}
            />
            <Input
              label="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              type="tel"
            />
            <Input label="Email" value={user?.email ?? ''} disabled hint="Email cannot be changed" />
            <Input label="Role" value={roleLabel} disabled hint="Role is managed by project owners" />

            <div className="flex justify-end pt-2">
              <Button onClick={handleSave} isLoading={saving}>
                <Save className="h-4 w-4" />
                Save Changes
              </Button>
            </div>
          </div>
        </div>

        {/* Projects membership */}
        <div className="rounded-xl bg-surface-container p-6 inner-glow">
          <h2 className="mb-4 text-label text-text-muted">Your Projects</h2>

          {!memberships || memberships.length === 0 ? (
            <p className="text-sm text-text-muted">You are not a member of any projects yet.</p>
          ) : (
            <div className="space-y-2">
              {memberships.map((m) => {
                if (!m.project) return null
                const memberRole = m.role as UserRole
                const mRoleLabel = ROLE_LABELS[memberRole] ?? m.role
                const mRoleColor = ROLE_COLORS[memberRole] ?? 'bg-surface-container-higher text-muted'

                return (
                  <a
                    key={m.id}
                    href={`/projects/${m.project.id}`}
                    className="flex items-center justify-between rounded-lg bg-surface-container-high p-3.5 transition-colors hover:bg-surface-input"
                  >
                    <div>
                      <p className="text-sm font-medium text-on-surface">{m.project.name}</p>
                      <p className="text-xs capitalize text-text-muted">
                        {m.project.status.replace('_', ' ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${mRoleColor}`}
                      >
                        {mRoleLabel}
                      </span>
                      <ChevronRight className="h-4 w-4 text-text-muted" />
                    </div>
                  </a>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
