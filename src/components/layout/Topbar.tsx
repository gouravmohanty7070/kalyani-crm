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
    <header className="glass-panel flex h-14 shrink-0 items-center justify-between border-b border-[rgba(56,58,55,0.5)] px-4 lg:px-6">
      <div>
        {title && (
          <h1 className="font-headline text-xl font-semibold text-on-surface lg:text-2xl">{title}</h1>
        )}
      </div>

      <div className="flex items-center gap-2">
        <NotificationBell />

        {profile && (
          <div className="flex items-center gap-2.5">
            <div className="hidden flex-col items-end sm:flex">
              <span className="text-sm font-medium text-on-surface">{profile.full_name}</span>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full architectural-gradient text-sm font-semibold text-background">
              {getInitials(profile.full_name)}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
