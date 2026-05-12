'use client'

import { useRef, useEffect } from 'react'
import { BellOff, CheckCheck } from 'lucide-react'
import { useNotifications, useMarkAsRead } from '@/hooks/use-notifications'
import { NotificationItem } from './NotificationItem'
import { useRouter } from 'next/navigation'
import type { Notification } from '@/hooks/use-notifications'

interface NotificationPanelProps {
  open: boolean
  onClose: () => void
}

export function NotificationPanel({ open, onClose }: NotificationPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const { data: notifications = [], isLoading } = useNotifications(20)
  const markAsRead = useMarkAsRead()
  const router = useRouter()

  useEffect(() => {
    if (!open) return
    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open, onClose])

  if (!open) return null

  function handleNotificationClick(notification: Notification) {
    if (!notification.is_read) {
      markAsRead.mutate({ ids: [notification.id] })
    }
    onClose()
    const url = getUrl(notification)
    router.push(url)
  }

  function handleMarkAllRead() {
    markAsRead.mutate({ all: true })
  }

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl bg-surface-container inner-glow sm:w-96"
    >
      <div className="flex items-center justify-between border-b border-[rgba(56,58,55,0.5)] px-4 py-3">
        <h3 className="font-headline text-sm font-semibold text-on-surface">Notifications</h3>
        <button
          onClick={handleMarkAllRead}
          className="flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-container"
          disabled={markAsRead.isPending}
        >
          <CheckCheck className="h-3.5 w-3.5" />
          Mark all read
        </button>
      </div>

      <div className="max-h-[400px] overflow-y-auto">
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
    </div>
  )
}

function getUrl(notification: Notification): string {
  const meta = notification.metadata
  if (meta?.task_id && meta?.block) return '/projects'
  if (meta?.milestone_id) return '/projects'
  if (notification.project_id) return `/projects/${notification.project_id}`
  return '/projects'
}
