'use client'

import Image from 'next/image'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import { UserMenu } from './UserMenu'

interface TopbarProps {
  title?: string
}

export function Topbar({ title }: TopbarProps) {
  return (
    <header className="glass-panel sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[rgba(56,58,55,0.5)] px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        {/* Branding stands in for the sidebar, which is hidden on mobile. */}
        <Image
          src="/logo.png"
          alt="Kalyani Construction Management"
          width={28}
          height={28}
          className="shrink-0 rounded-md lg:hidden"
        />
        {title && (
          <h1 className="truncate font-headline text-lg font-semibold text-on-surface sm:text-xl lg:text-2xl">
            {title}
          </h1>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  )
}
