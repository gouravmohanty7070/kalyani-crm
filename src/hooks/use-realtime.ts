'use client'

import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js'

type TableName =
  | 'checklist_tasks'
  | 'daily_logs'
  | 'project_inventory'
  | 'milestones'
  | 'blocks'
  | 'projects'

interface UseRealtimeOptions {
  table: TableName
  filter?: string
  queryKeys: string[][]
}

export function useRealtime({ table, filter, queryKeys }: UseRealtimeOptions) {
  const queryClient = useQueryClient()
  const supabase = createClient()

  useEffect(() => {
    const channelName = `realtime:${table}${filter ? `:${filter}` : ''}`

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter,
        },
        (_payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
          queryKeys.forEach((key) => {
            queryClient.invalidateQueries({ queryKey: key })
          })
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [table, filter, queryKeys, queryClient, supabase])
}

export function useProjectsListRealtime() {
  useRealtime({
    table: 'projects',
    queryKeys: [['projects']],
  })
}

export function useProjectRealtime(projectId: string) {
  useRealtime({
    table: 'checklist_tasks',
    queryKeys: [['projects', projectId], ['projects']],
  })
  useRealtime({
    table: 'daily_logs',
    filter: `project_id=eq.${projectId}`,
    queryKeys: [['daily-logs', projectId]],
  })
  useRealtime({
    table: 'project_inventory',
    filter: `project_id=eq.${projectId}`,
    queryKeys: [['inventory', projectId]],
  })
}
