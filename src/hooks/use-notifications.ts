'use client'

import { useEffect, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/use-user'
import toast from 'react-hot-toast'

export interface Notification {
  id: string
  project_id: string | null
  recipient_id: string
  type: string
  category: string
  title: string
  body: string
  metadata: Record<string, unknown>
  is_read: boolean
  created_at: string
}

export function useNotifications(limit = 20) {
  const supabase = createClient()
  const queryClient = useQueryClient()
  const { user } = useUser()

  const query = useQuery<Notification[]>({
    queryKey: ['notifications', limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit)

      if (error) throw new Error(error.message)
      return (data ?? []) as Notification[]
    },
    enabled: !!user,
    refetchInterval: 60_000,
  })

  useEffect(() => {
    if (!user) return

    const channel = supabase
      .channel('notifications-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        (payload) => {
          const newNotification = payload.new as Notification
          queryClient.setQueryData<Notification[]>(['notifications', limit], (old) =>
            old ? [newNotification, ...old].slice(0, limit) : [newNotification],
          )
          queryClient.invalidateQueries({ queryKey: ['unread-count'] })
          toast(newNotification.title, { icon: '🔔' })
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user, supabase, queryClient, limit])

  return query
}

export function useUnreadCount() {
  const supabase = createClient()
  const { user } = useUser()

  return useQuery<number>({
    queryKey: ['unread-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('is_read', false)

      if (error) throw new Error(error.message)
      return count ?? 0
    },
    enabled: !!user,
    refetchInterval: 30_000,
  })
}

export function useMarkAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params: { ids?: string[]; all?: boolean }) => {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      })
      if (!res.ok) throw new Error('Failed to mark as read')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      queryClient.invalidateQueries({ queryKey: ['unread-count'] })
    },
  })
}

export function useNotificationUrl(notification: Notification): string {
  const meta = notification.metadata
  if (meta?.task_id && meta?.block) {
    return `/projects`
  }
  if (meta?.milestone_id) {
    return `/projects`
  }
  if (notification.project_id) {
    return `/projects/${notification.project_id}`
  }
  return '/projects'
}
