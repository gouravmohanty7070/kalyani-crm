'use client'

import { Bell, Search } from 'lucide-react'
import { useUser } from '@/hooks/use-user'
import { Button } from '@/components/ui/Button'
import { getInitials } from '@/lib/utils'
import { ROLE_COLORS, ROLE_LABELS } from '@/constants/roles'
import { cn } from '@/lib/utils'

interface TopbarProps {
  title?: string
}

export function Topbar({ title }: TopbarProps) {
  const { profile } = useUser()

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-stone-200 bg-white px-4 lg:px-6">
      {/* Page title */}
      <div>
        {title && <h1 className="text-lg font-semibold text-stone-900">{title}</h1>}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Search">
          <Search className="h-4 w-4 text-stone-500" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Notifications">
          <Bell className="h-4 w-4 text-stone-500" />
        </Button>

        {profile && (
          <div className="ml-1 flex items-center gap-2">
            <div className="hidden flex-col items-end sm:flex">
              <span className="text-sm font-medium text-stone-900">{profile.full_name}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                  ROLE_COLORS[profile.role],
                )}
              >
                {ROLE_LABELS[profile.role]}
              </span>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
              {getInitials(profile.full_name)}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
