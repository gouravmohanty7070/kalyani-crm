'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Building2,
  ClipboardList,
  Package,
  BarChart3,
  Settings,
  LogOut,
  HardHat,
  ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useUser } from '@/hooks/use-user'
import { ROLE_LABELS, ROLE_COLORS } from '@/constants/roles'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { getInitials } from '@/lib/utils'

const NAV_ITEMS = [
  { label: 'Projects', href: '/projects', icon: Building2 },
  { label: 'Daily Log', href: '/daily-log', icon: ClipboardList },
  { label: 'Inventory', href: '/inventory', icon: Package },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'Settings', href: '/settings', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const { profile } = useUser()
  const router = useRouter()

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <aside className="flex h-full w-64 flex-col border-r border-stone-200 bg-white">
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 border-b border-stone-200 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500">
          <HardHat className="h-5 w-5 text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-stone-900">Kalyani CRM</p>
          <p className="text-xs text-stone-500">Construction</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
            const isActive = pathname === href || pathname.startsWith(href + '/')
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-brand-50 text-brand-600'
                      : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900',
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive ? 'text-brand-500' : 'text-stone-400 group-hover:text-stone-600',
                    )}
                  />
                  {label}
                  {isActive && <ChevronRight className="ml-auto h-3 w-3 text-brand-400" />}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* User profile */}
      <div className="border-t border-stone-200 p-3">
        {profile && (
          <div className="flex items-center gap-3 rounded-lg p-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
              {getInitials(profile.full_name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-stone-900">{profile.full_name}</p>
              <span
                className={cn(
                  'inline-block rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                  ROLE_COLORS[profile.role],
                )}
              >
                {ROLE_LABELS[profile.role]}
              </span>
            </div>
            <button
              onClick={handleSignOut}
              className="rounded-md p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-600"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  )
}
