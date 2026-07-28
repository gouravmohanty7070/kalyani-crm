'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { friendlyDbError } from '@/lib/db-errors'
import { BLOCKS_KEY } from './use-blocks'
import { PROJECTS_KEY } from './use-projects'

export function useUpdateTaskStatus() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({ taskId, status }: { taskId: string; status: 'pending' | 'ongoing' | 'completed' }) => {
      const { error } = await supabase
        .from('checklist_tasks')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', taskId)

      if (error) throw new Error(error.message)
      return status
    },
    onSuccess: (status) => {
      if (status === 'ongoing') {
        toast.success('Marked in progress — awaiting verification')
      } else if (status === 'completed') {
        toast.success('Verified and completed')
      }
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
    },
    onError: (err) => {
      // The database trigger blocks supervisors from completing a task; surface
      // that as guidance rather than a raw Postgres error.
      const message = err instanceof Error ? err.message : 'Failed to update task'
      toast.error(
        message.includes('Supervisors can mark')
          ? 'Only a site incharge can verify and complete a task.'
          : message,
      )
    },
  })
}

export function useCreateTask() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({
      milestoneId,
      title,
      description,
      sortOrder,
    }: {
      milestoneId: string
      title: string
      description?: string
      sortOrder: number
    }) => {
      const { data, error } = await supabase
        .from('checklist_tasks')
        .insert({
          milestone_id: milestoneId,
          title,
          description: description || null,
          sort_order: sortOrder,
          status: 'pending',
        })
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data
    },
    onSuccess: () => {
      toast.success('Task added')
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to add task')
    },
  })
}

export function useUpdateTask() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({
      taskId,
      title,
      description,
    }: {
      taskId: string
      title: string
      description?: string
    }) => {
      const { error } = await supabase
        .from('checklist_tasks')
        .update({
          title,
          description: description || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', taskId)

      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      toast.success('Task updated')
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to update task')
    },
  })
}

export function useDeleteTask() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await supabase.from('checklist_tasks').delete().eq('id', taskId)
      if (error) throw new Error(friendlyDbError(error, 'Failed to delete task'))
    },
    onSuccess: () => {
      toast.success('Task deleted')
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete task')
    },
  })
}

export function useReorderTasks() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({ orderedIds }: { orderedIds: string[] }) => {
      const results = await Promise.allSettled(
        orderedIds.map((id, index) =>
          supabase
            .from('checklist_tasks')
            .update({ sort_order: index })
            .eq('id', id),
        ),
      )
      const failures = results.filter((r) => r.status === 'rejected')
      if (failures.length > 0) {
        throw new Error(`Failed to reorder ${failures.length} tasks. Please refresh and try again.`)
      }
      const errors = results
        .filter((r) => r.status === 'fulfilled')
        .filter((r) => r.value.error)
      if (errors.length > 0) {
        throw new Error(`Failed to reorder ${errors.length} tasks. Please refresh and try again.`)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to reorder tasks')
    },
  })
}
