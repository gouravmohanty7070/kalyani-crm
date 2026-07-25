'use client'

import { useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { useUser } from '@/hooks/use-user'
import toast from 'react-hot-toast'

export const NOTIFICATIONS_KEY = 'notifications'
export const UNREAD_COUNT_KEY = 'unread-count'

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
  const userId = user?.id

  const query = useQuery<Notification[]>({
    queryKey: [NOTIFICATIONS_KEY, userId, limit],
    queryFn: async () => {
      if (!userId) return []

      // Filtering by recipient explicitly (rather than relying on RLS alone)
      // keeps the query on the (recipient_id, is_read, created_at) index.
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit)

      if (error) throw new Error(error.message)
      return (data ?? []) as Notification[]
    },
    enabled: !!userId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })

  useEffect(() => {
    if (!userId) return

    // Channel name is per-user so switching accounts cannot reuse a stale
    // subscription bound to the previous recipient filter.
    const channel = supabase
      .channel(`notifications-realtime-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          const incoming = payload.new as Notification
          // Invalidate rather than patch a single key: the list is cached per
          // limit, and the badge count lives in its own query.
          queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_KEY, userId] })
          queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_KEY, userId] })
          toast(incoming.title, { icon: '🔔' })
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_KEY, userId] })
          queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_KEY, userId] })
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, supabase, queryClient])

  return query
}

export function useUnreadCount() {
  const supabase = createClient()
  const { user } = useUser()
  const userId = user?.id

  return useQuery<number>({
    queryKey: [UNREAD_COUNT_KEY, userId],
    queryFn: async () => {
      if (!userId) return 0

      const { count, error } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_id', userId)
        .eq('is_read', false)

      if (error) throw new Error(error.message)
      return count ?? 0
    },
    enabled: !!userId,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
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
      queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_KEY] })
      queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_KEY] })
    },
    onError: () => {
      toast.error('Could not update notifications')
    },
  })
}
