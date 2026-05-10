'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import type { Project, Tables } from '@/types/index'
import type { CreateProjectInput } from '@/lib/validations/project'

type ProjectListItem = Tables<'projects'> & {
  blocks: { id: string; progress_pct: number }[]
  project_members: { id: string }[]
}

export const PROJECTS_KEY = 'projects'

export function useProjects() {
  const supabase = createClient()

  return useQuery({
    queryKey: [PROJECTS_KEY],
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
    queryKey: [PROJECTS_KEY, id],
    queryFn: async () => {
      const client = supabase as ReturnType<typeof createClient> & { from: (t: string) => any }
      const { data, error } = await client
        .from('projects')
        .select(
          `
          *,
          blocks (
            *,
            milestones ( id, name, status, progress_pct, sort_order )
          ),
          project_members (
            id, role, user_id,
            profile:profiles ( id, full_name, avatar_url )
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
      const { data, error } = await (supabase as any).from('projects').insert(input).select().single()

      if (error) throw new Error(error.message)
      return data as Project
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
    },
  })
}

export function useUpdateProject() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<Project> & { id: string }) => {
      // Strip server-managed columns before sending update
      const { updated_at: _u, created_at: _c, created_by: _cb, progress_pct: _p, ...rest } = input
      const { data, error } = await (supabase as any)
        .from('projects')
        .update({ ...rest, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data as Project
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY, data.id] })
    },
  })
}

export function useDeleteProject() {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('projects').delete().eq('id', id)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PROJECTS_KEY] })
    },
  })
}
