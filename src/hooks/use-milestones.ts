'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { friendlyDbError } from '@/lib/db-errors'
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
      plannedStart,
      plannedEnd,
    }: {
      blockId: string
      name: string
      sortOrder: number
      plannedStart?: string | null
      plannedEnd?: string | null
    }) => {
      const { data, error } = await supabase
        .from('milestones')
        .insert({
          block_id: blockId,
          name,
          sort_order: sortOrder,
          status: 'pending',
          planned_start: plannedStart || null,
          planned_end: plannedEnd || null,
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

/**
 * Target dates only. Kept separate from the create path because these get
 * filled in later, once the schedule is agreed, and they are what the schedule
 * variance reporting reads.
 */
export function useUpdateMilestoneDates() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({
      milestoneId,
      plannedStart,
      plannedEnd,
    }: {
      milestoneId: string
      plannedStart: string | null
      plannedEnd: string | null
    }) => {
      if (plannedStart && plannedEnd && plannedEnd < plannedStart) {
        throw new Error('Target end date cannot be before the target start date')
      }

      const { error } = await supabase
        .from('milestones')
        .update({ planned_start: plannedStart || null, planned_end: plannedEnd || null })
        .eq('id', milestoneId)

      if (error) throw new Error(friendlyDbError(error, 'Failed to save target dates'))
    },
    onSuccess: () => {
      toast.success('Target dates saved')
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to save target dates')
    },
  })
}

export function useReorderMilestones() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({ orderedIds }: { orderedIds: string[] }) => {
      const results = await Promise.allSettled(
        orderedIds.map((id, index) =>
          supabase.from('milestones').update({ sort_order: index }).eq('id', id),
        ),
      )

      const rejected = results.filter((r) => r.status === 'rejected').length
      const failed = results.filter((r) => r.status === 'fulfilled' && r.value.error).length

      if (rejected + failed > 0) {
        throw new Error(
          `Could not reorder ${rejected + failed} milestone(s). Please refresh and try again.`,
        )
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to reorder milestones')
      // Snap back to the server order so the UI never lies about the saved state.
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
    },
  })
}

export function useDeleteMilestone() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async (milestoneId: string) => {
      const { error } = await supabase.from('milestones').delete().eq('id', milestoneId)
      if (error) throw new Error(friendlyDbError(error, 'Failed to delete milestone'))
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
