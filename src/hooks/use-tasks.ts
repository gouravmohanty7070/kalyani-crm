'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { BLOCKS_KEY } from './use-blocks'
import { PROJECTS_KEY } from './use-projects'

export function useUpdateTaskStatus() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({ taskId, status }: { taskId: string; status: string }) => {
      const { error } = await (supabase as any)
        .from('checklist_tasks')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', taskId)

      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to update task')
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
      const { data, error } = await (supabase as any)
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
      const { error } = await (supabase as any)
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
      if (error) throw new Error(error.message)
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
      const updates = orderedIds.map((id, index) =>
        (supabase as any)
          .from('checklist_tasks')
          .update({ sort_order: index })
          .eq('id', id),
      )
      const results = await Promise.all(updates)
      const failed = results.find((r) => r.error)
      if (failed?.error) throw new Error(failed.error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [BLOCKS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to reorder tasks')
    },
  })
}
