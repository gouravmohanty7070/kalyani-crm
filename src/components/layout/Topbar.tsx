'use client'

import { useUser } from '@/hooks/use-user'
import { getInitials } from '@/lib/utils'
import { NotificationBell } from '@/components/notifications/NotificationBell'

interface TopbarProps {
  title?: string
}

export function Topbar({ title }: TopbarProps) {
  const { profile } = useUser()

  return (
    <header className="flex h-14 shrink-0 items-center justify-between bg-surface-card px-4 shadow-topbar lg:px-6">
      <div>
        {title && (
          <h1 className="text-xl font-semibold text-text-primary lg:text-2xl">{title}</h1>
        )}
      </div>

      <div className="flex items-center gap-2">
        <NotificationBell />

        {profile && (
          <div className="flex items-center gap-2.5">
            <div className="hidden flex-col items-end sm:flex">
              <span className="text-sm font-medium text-text-primary">{profile.full_name}</span>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-semibold text-white">
              {getInitials(profile.full_name)}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
