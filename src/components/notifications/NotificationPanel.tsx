'use client'

import { useRouter } from 'next/navigation'
import { BellOff, CheckCheck } from 'lucide-react'
import { Popover } from '@/components/ui/Popover'
import { useNotifications, useMarkAsRead } from '@/hooks/use-notifications'
import { NotificationItem } from './NotificationItem'
import type { Notification } from '@/hooks/use-notifications'

interface NotificationPanelProps {
  anchorRef: React.RefObject<HTMLElement | null>
  open: boolean
  onClose: () => void
}

export function NotificationPanel({ anchorRef, open, onClose }: NotificationPanelProps) {
  const { data: notifications = [], isLoading } = useNotifications(20)
  const markAsRead = useMarkAsRead()
  const router = useRouter()

  const hasUnread = notifications.some((n) => !n.is_read)

  function handleNotificationClick(notification: Notification) {
    if (!notification.is_read) {
      markAsRead.mutate({ ids: [notification.id] })
    }
    onClose()
    router.push(getUrl(notification))
  }

  return (
    <Popover
      anchorRef={anchorRef}
      open={open}
      onClose={onClose}
      width={384}
      label="Notifications"
      className="flex flex-col"
    >
      <div className="flex shrink-0 items-center justify-between border-b border-[rgba(56,58,55,0.5)] px-4 py-3">
        <h3 className="font-headline text-sm font-semibold text-on-surface">Notifications</h3>
        {hasUnread && (
          <button
            onClick={() => markAsRead.mutate({ all: true })}
            className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10 hover:text-primary-container disabled:opacity-50"
            disabled={markAsRead.isPending}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-muted">
            <BellOff className="h-8 w-8" />
            <p className="text-sm">No notifications yet</p>
          </div>
        ) : (
          <div className="divide-y divide-[rgba(56,58,55,0.3)]">
            {notifications.map((n) => (
              <NotificationItem
                key={n.id}
                notification={n}
                onClick={() => handleNotificationClick(n)}
              />
            ))}
          </div>
        )}
      </div>
    </Popover>
  )
}

function getUrl(notification: Notification): string {
  const meta = notification.metadata
  const projectId = typeof meta?.project_id === 'string' ? meta.project_id : notification.project_id

  if (typeof meta?.daily_log_id === 'string') return '/daily-log'
  if (meta?.material || meta?.qty) return '/inventory'
  if (projectId) return `/projects/${projectId}`
  return '/projects'
}
