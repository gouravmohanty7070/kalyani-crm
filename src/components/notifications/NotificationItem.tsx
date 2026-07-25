'use client'

import {
  CheckCircle2,
  AlertTriangle,
  Package,
  Users,
  BarChart3,
  Trophy,
  ShoppingCart,
  FileText,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Notification } from '@/hooks/use-notifications'

const CATEGORY_CONFIG: Record<
  string,
  { icon: React.ElementType; className: string }
> = {
  progress: { icon: CheckCircle2, className: 'text-status-completed bg-status-completed/15' },
  delays: { icon: AlertTriangle, className: 'text-error bg-error/15' },
  materials: { icon: Package, className: 'text-status-delayed bg-status-delayed/15' },
  attendance: { icon: Users, className: 'text-status-ongoing bg-status-ongoing/15' },
  reports: { icon: BarChart3, className: 'text-primary bg-primary/10' },
  achievements: { icon: Trophy, className: 'text-primary bg-primary/10' },
  requests: { icon: ShoppingCart, className: 'text-status-delayed bg-status-delayed/15' },
  documents: { icon: FileText, className: 'text-status-ongoing bg-status-ongoing/15' },
}

function relativeTime(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diffMs = now - then
  const diffMin = Math.floor(diffMs / 60_000)

  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay === 1) return 'Yesterday'
  if (diffDay < 7) return `${diffDay}d ago`
  return new Date(dateStr).toLocaleDateString()
}

interface NotificationItemProps {
  notification: Notification
  onClick?: () => void
}

export function NotificationItem({ notification, onClick }: NotificationItemProps) {
  const config = CATEGORY_CONFIG[notification.category] ?? CATEGORY_CONFIG.progress
  const Icon = config.icon

  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-container-high',
        !notification.is_read && 'bg-primary/5',
      )}
    >
      {!notification.is_read && (
        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />
      )}
      {notification.is_read && <span className="mt-2 h-2 w-2 shrink-0" />}

      <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', config.className)}>
        <Icon className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-sm', !notification.is_read ? 'font-semibold text-on-surface' : 'font-medium text-on-surface')}>
          {notification.title}
        </p>
        <p className="mt-0.5 line-clamp-2 text-xs text-muted">{notification.body}</p>
        <p className="mt-1 text-[11px] text-muted">{relativeTime(notification.created_at)}</p>
      </div>
    </button>
  )
}
