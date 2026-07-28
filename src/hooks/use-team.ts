'use client'

import { useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { friendlyDbError } from '@/lib/db-errors'
import type { Enums } from '@/types/database'

export const TEAM_KEY = 'team'

export interface TeamMember {
  id: string
  role: string
  user_id: string
  profile: {
    id: string
    full_name: string
    phone: string | null
    avatar_url: string | null
  } | null
}

export function useTeam(projectId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [TEAM_KEY, projectId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('project_members')
        .select('id, role, user_id, profile:profiles(id, full_name, phone, avatar_url)')
        .eq('project_id', projectId)

      if (error) throw new Error(error.message)
      return (data ?? []) as TeamMember[]
    },
    enabled: !!projectId,
  })
}

/**
 * Returns a lookup that turns a profile id into a display name, for showing who
 * marked or verified work. Falls back to null so callers can hide the label.
 */
export function useProjectMemberNames(projectId: string) {
  const { data: team } = useTeam(projectId)

  return useCallback(
    (userId: string | null): string | null => {
      if (!userId) return null
      const member = team?.find((m) => m.user_id === userId)
      return member?.profile?.full_name ?? null
    },
    [team],
  )
}

export function useAddMember(projectId: string) {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({ email, role }: { email: string; role: Enums<'user_role'> }) => {
      // 1. Find the user by email — look up auth user via profiles or a direct email match.
      // The profiles table doesn't store email, so we use an RPC or
      // query auth.users indirectly. Since we can't query auth.users directly,
      // we'll use the Supabase admin endpoint workaround: search profiles by full_name
      // or look up via a server call. For simplicity, we expose a small API route.
      const res = await fetch(`/api/lookup-user?email=${encodeURIComponent(email)}`)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? 'Failed to look up user')
      }
      const { userId } = (await res.json()) as { userId: string }

      // 2. Check if already a member
      const { data: existing } = await supabase
        .from('project_members')
        .select('id')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .maybeSingle()

      if (existing) {
        throw new Error('This user is already a member of this project.')
      }

      // 3. Insert
      const { error } = await supabase
        .from('project_members')
        .insert({ project_id: projectId, user_id: userId, role })

      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      toast.success('Member added!')
      queryClient.invalidateQueries({ queryKey: [TEAM_KEY, projectId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to add member')
    },
  })
}

export function useUpdateMemberRole(projectId: string) {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: Enums<'user_role'> }) => {
      const { error } = await supabase
        .from('project_members')
        .update({ role })
        .eq('id', memberId)

      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      toast.success('Role updated')
      queryClient.invalidateQueries({ queryKey: [TEAM_KEY, projectId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to update role')
    },
  })
}

export function useRemoveMember(projectId: string) {
  const queryClient = useQueryClient()
  const supabase = createClient()

  return useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase.from('project_members').delete().eq('id', memberId)
      if (error) throw new Error(friendlyDbError(error, 'Failed to remove member'))
    },
    onSuccess: () => {
      toast.success('Member removed')
      queryClient.invalidateQueries({ queryKey: [TEAM_KEY, projectId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to remove member')
    },
  })
}
