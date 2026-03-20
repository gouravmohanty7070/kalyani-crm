'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import type { Project, Tables } from '@/types/index'
import type { CreateProjectInput } from '@/lib/validations/project'

type ProjectListItem = Tables<'projects'> & {
  blocks: { id: string; progress_pct: number }[]
  project_members: { id: string }[]
}

const QUERY_KEY = 'projects'

export function useProjects() {
  const supabase = createClient()

  return useQuery({
    queryKey: [QUERY_KEY],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('projects')
        .select(
          `
          *,
          blocks(id, progress_pct),
          project_members(id)
        `,
        )
        .order('updated_at', { ascending: false })

      if (error) throw new Error(error.message)
      return (data ?? []) as ProjectListItem[]
    },
  })
}

export function useProject(id: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [QUERY_KEY, id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('projects')
        .select(
          `
          *,
          blocks (
            *,
            milestones (
              *,
              checklist_tasks (*)
            )
          ),
          project_members (
            *,
            profile:profiles (*)
          )
        `,
        )
        .eq('id', id)
        .single()

      if (error) throw new Error(error.message)
      return data
    },
    enabled: !!id,
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async (input: CreateProjectInput & { created_by: string }) => {
      const client = supabase as any
      const { data, error } = await client.from('projects').insert(input).select().single()

      if (error) throw new Error(error.message)
      return data as Project
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] })
    },
  })
}

export function useUpdateProject() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({ id, updated_at: _u, ...input }: Partial<Project> & { id: string }) => {
      const client = supabase as any
      const { data, error } = await client
        .from('projects')
        .update({ ...input, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as Project
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] })
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY, data.id] })
    },
  })
}
