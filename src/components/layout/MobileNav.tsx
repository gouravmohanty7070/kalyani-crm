'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Building2, ClipboardList, Package, BarChart3, Menu } from 'lucide-react'
import { cn } from '@/lib/utils'

const MOBILE_NAV_ITEMS = [
  { label: 'Projects', href: '/projects', icon: Building2 },
  { label: 'Daily Log', href: '/daily-log', icon: ClipboardList },
  { label: 'Inventory', href: '/inventory', icon: Package },
  { label: 'Reports', href: '/reports', icon: BarChart3 },
  { label: 'More', href: '/settings', icon: Menu },
]

export function MobileNav() {
  const pathname = usePathname()

  return (
    <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-40 border-t border-stone-200 bg-white lg:hidden">
      <ul className="flex h-16 items-stretch">
        {MOBILE_NAV_ITEMS.map(({ label, href, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(href + '/')
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className={cn(
                  'touch-target flex h-full flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors',
                  isActive ? 'text-brand-500' : 'text-stone-500',
                )}
              >
                <Icon
                  className={cn('h-5 w-5', isActive ? 'text-brand-500' : 'text-stone-400')}
                />
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
