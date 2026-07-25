'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Building2, ClipboardList, Package, BarChart3 } from 'lucide-react'
import { cn } from '@/lib/utils'

// Account details and sign-out live in the top-right user menu, not here.
const NAV_ITEMS = [
  { label: 'Projects', href: '/projects', icon: Building2 },
  { label: 'Daily Log', href: '/daily-log', icon: ClipboardList },
  { label: 'Materials', href: '/inventory', icon: Package },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
]

export function MobileNav() {
  const pathname = usePathname()

  return (
    <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-40 border-t border-[rgba(56,58,55,0.5)] bg-surface-container lg:hidden">
      <ul className="flex h-16 items-stretch">
        {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(href + '/')
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className="touch-target flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors"
              >
                <Icon
                  className={cn(
                    'h-5 w-5',
                    isActive ? 'text-primary' : 'text-muted',
                  )}
                />
                <span className={isActive ? 'text-primary' : 'text-muted'}>
                  {label}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
