'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Building2, ClipboardList, Package, BarChart3, LogOut } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUser } from '@/hooks/use-user'
import { Avatar } from '@/components/ui/Avatar'
import { ProfileModal } from '@/components/profile/ProfileModal'
import { ROLE_LABELS } from '@/constants/roles'

const NAV_ITEMS = [
  { label: 'Projects', href: '/projects', icon: Building2 },
  { label: 'Daily Log', href: '/daily-log', icon: ClipboardList },
  { label: 'Materials', href: '/inventory', icon: Package },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
]

export function Sidebar() {
  const pathname = usePathname()
  const { profile } = useUser()
  const [profileOpen, setProfileOpen] = useState(false)

  return (
    <aside className="flex h-full w-64 flex-col bg-surface-container">
      <div className="flex h-16 items-center gap-3 px-5">
        <Image
          src="/logo.png"
          alt="Kalyani"
          width={40}
          height={40}
          className="rounded-lg"
        />
        <div>
          <p className="font-headline text-sm font-bold text-primary">Kalyani</p>
          <p className="text-[11px] text-muted">Construction Management</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
            const isActive = pathname === href || pathname.startsWith(href + '/')
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'architectural-gradient text-background'
                      : 'text-on-surface hover:bg-surface-container-high',
                  )}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="inner-glow border-t border-[rgba(56,58,55,0.5)] p-3">
        {profile && (
          <button
            onClick={() => setProfileOpen(true)}
            className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-surface-container-high"
          >
            <Avatar name={profile.full_name} url={profile.avatar_url} size={32} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-on-surface">{profile.full_name}</p>
              <p className="text-[11px] text-primary">
                {ROLE_LABELS[profile.role]}
              </p>
            </div>
          </button>
        )}
        <a
          href="/api/auth/signout"
          className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-container-high hover:text-primary"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </a>
      </div>

      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </aside>
  )
}
