'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { BLOCKS_KEY } from './use-blocks'
import { PROJECTS_KEY } from './use-projects'

export function useCreateMilestone() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({
      blockId,
      name,
      sortOrder,
    }: {
      blockId: string
      name: string
      sortOrder: number
    }) => {
      const { data, error } = await (supabase as any)
        .from('milestones')
        .insert({
          block_id: blockId,
          name,
          sort_order: sortOrder,
          status: 'pending',
        })
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data
    },
    onSuccess: () => {
      toast.success('Milestone added')
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to add milestone')
    },
  })
}

export function useDeleteMilestone() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async (milestoneId: string) => {
      const { error } = await supabase.from('milestones').delete().eq('id', milestoneId)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      toast.success('Milestone deleted')
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete milestone')
    },
  })
}
