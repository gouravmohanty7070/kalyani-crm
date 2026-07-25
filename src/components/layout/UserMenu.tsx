'use client'

import { useCallback, useRef, useState } from 'react'
import { Camera, ChevronDown, LogOut, Phone, User as UserIcon } from 'lucide-react'
import { Popover } from '@/components/ui/Popover'
import { Avatar } from '@/components/ui/Avatar'
import { ProfileModal } from '@/components/profile/ProfileModal'
import { PushToggle } from '@/components/pwa/PushPrompt'
import { useUser } from '@/hooks/use-user'
import { ROLE_LABELS } from '@/constants/roles'

/**
 * Name + photo in the top-right corner. Tapping it opens the account menu,
 * which holds the profile details and is the only way to sign out on mobile
 * (the sidebar is desktop-only).
 */
export function UserMenu() {
  const { profile, user } = useUser()
  const [open, setOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const toggle = useCallback(() => setOpen((prev) => !prev), [])
  const close = useCallback(() => setOpen(false), [])

  const openProfile = useCallback(() => {
    setOpen(false)
    setProfileOpen(true)
  }, [])

  if (!profile) return null

  const roleLabel = ROLE_LABELS[profile.role] ?? profile.role

  return (
    <>
      <button
        ref={buttonRef}
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex h-10 min-w-10 items-center gap-2 rounded-lg px-1 transition-colors hover:bg-surface-container-high active:scale-[0.98] sm:px-2"
      >
        <span className="hidden min-w-0 flex-col items-end sm:flex">
          <span className="max-w-[10rem] truncate text-sm font-medium leading-tight text-on-surface">
            {profile.full_name}
          </span>
          <span className="text-[11px] leading-tight text-primary">{roleLabel}</span>
        </span>
        <Avatar name={profile.full_name} url={profile.avatar_url} size={36} highlight />
        <ChevronDown
          className={`hidden h-4 w-4 shrink-0 text-muted transition-transform sm:block ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <Popover anchorRef={buttonRef} open={open} onClose={close} width={272} label="Account menu">
        <div className="border-b border-[rgba(56,58,55,0.5)] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <button
              onClick={openProfile}
              aria-label="Change profile photo"
              className="group relative rounded-full"
            >
              <Avatar name={profile.full_name} url={profile.avatar_url} size={48} highlight />
              <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-surface-container-high text-primary">
                <Camera className="h-3 w-3" />
              </span>
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-on-surface">{profile.full_name}</p>
              {user?.email && <p className="truncate text-xs text-muted">{user.email}</p>}
              <span className="mt-1 inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                {roleLabel}
              </span>
            </div>
          </div>

          {profile.phone && (
            <p className="mt-2.5 flex items-center gap-1.5 text-xs text-muted">
              <Phone className="h-3 w-3 shrink-0" />
              {profile.phone}
            </p>
          )}
        </div>

        <nav className="p-1.5">
          <button
            onClick={openProfile}
            className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-on-surface transition-colors hover:bg-surface-container-high"
          >
            <UserIcon className="h-4 w-4 shrink-0 text-muted" />
            My Profile
          </button>
          <button
            onClick={openProfile}
            className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-on-surface transition-colors hover:bg-surface-container-high"
          >
            <Camera className="h-4 w-4 shrink-0 text-muted" />
            {profile.avatar_url ? 'Change Photo' : 'Add Photo'}
          </button>
          <div className="rounded-lg px-3 py-2">
            <PushToggle />
          </div>
        </nav>

        <div className="border-t border-[rgba(56,58,55,0.5)] p-1.5">
          {/* Full page navigation so Supabase cookies are cleared server-side. */}
          <a
            href="/api/auth/signout"
            className="flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm text-error transition-colors hover:bg-error/10"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            Sign Out
          </a>
        </div>
      </Popover>

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  )
}
