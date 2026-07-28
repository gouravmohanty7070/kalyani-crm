'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { friendlyDbError } from '@/lib/db-errors'
import { PROJECTS_KEY } from './use-projects'

export const BLOCKS_KEY = 'blocks'

export function useBlock(blockId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [BLOCKS_KEY, blockId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('blocks')
        .select(
          `id, name, sort_order, progress_pct, project_id, created_at, updated_at,
           milestones (
             id, name, sort_order, status, progress_pct, planned_start, planned_end,
             actual_start, actual_end, block_id, created_at, updated_at,
             checklist_tasks (
               id, title, description, sort_order, status, assigned_to, milestone_id,
               created_at, updated_at, marked_by, marked_at, verified_by, verified_at
             )
           )`,
        )
        .eq('id', blockId)
        .single()

      if (error) throw new Error(error.message)
      return data as BlockWithMilestones
    },
    enabled: !!blockId,
  })
}

export function useCreateBlock() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({
      projectId,
      blockName,
      sortOrder,
    }: {
      projectId: string
      blockName: string
      sortOrder: number
    }) => {
      const { data, error } = await supabase.rpc('create_block_with_defaults', {
        p_project_id: projectId,
        p_block_name: blockName,
        p_sort_order: sortOrder,
      })

      if (error) throw new Error(error.message)
      return data as unknown as string
    },
    onSuccess: (_data, variables) => {
      toast.success(`${variables.blockName} added with default milestones!`)
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY, variables.projectId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to create block')
    },
  })
}

export function useDeleteBlock() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async (blockId: string) => {
      const { error } = await supabase.from('blocks').delete().eq('id', blockId)
      if (error) throw new Error(friendlyDbError(error, 'Failed to delete block'))
    },
    onSuccess: () => {
      toast.success('Block deleted')
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete block')
    },
  })
}

// Types
export interface TaskRow {
  id: string
  title: string
  description: string | null
  sort_order: number
  status: 'pending' | 'ongoing' | 'completed'
  assigned_to: string | null
  milestone_id: string
  created_at: string
  updated_at: string
  /** Who reported the work as started (usually the site supervisor). */
  marked_by: string | null
  marked_at: string | null
  /** Who signed the work off (site incharge or above). */
  verified_by: string | null
  verified_at: string | null
}

export interface MilestoneRow {
  id: string
  name: string
  sort_order: number
  status: 'pending' | 'ongoing' | 'completed'
  progress_pct: number
  planned_start: string | null
  planned_end: string | null
  actual_start: string | null
  actual_end: string | null
  block_id: string
  created_at: string
  updated_at: string
  checklist_tasks: TaskRow[]
}

export interface BlockWithMilestones {
  id: string
  name: string
  sort_order: number
  progress_pct: number
  project_id: string
  created_at: string
  updated_at: string
  milestones: MilestoneRow[]
}
