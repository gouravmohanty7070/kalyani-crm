'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { useAuthStore } from '@/store/auth.store'
import { uploadAvatar, deleteAvatar } from '@/lib/storage'
import { compressImage } from '@/utils/image-compress'
import { TEAM_KEY } from './use-team'

export const MY_PROJECTS_KEY = 'my-projects'

/** 5 MB, matching the avatars bucket limit. */
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024

export interface MyMembership {
  id: string
  role: string
  project: { id: string; name: string; status: string } | null
}

export function useMyMemberships(userId: string | undefined) {
  const supabase = createClient()

  return useQuery({
    queryKey: [MY_PROJECTS_KEY, userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('project_members')
        .select('id, role, project:projects(id, name, status)')
        .eq('user_id', userId!)

      if (error) throw new Error(error.message)
      return (data ?? []) as MyMembership[]
    },
    enabled: !!userId,
  })
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  const setProfile = useAuthStore((s) => s.setProfile)

  return useMutation({
    mutationFn: async ({
      userId,
      fullName,
      phone,
    }: {
      userId: string
      fullName: string
      phone: string | null
    }) => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('profiles')
        .update({ full_name: fullName, phone })
        .eq('id', userId)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data
    },
    onSuccess: (profile) => {
      setProfile(profile)
      toast.success('Profile updated')
      queryClient.invalidateQueries({ queryKey: [TEAM_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Could not update your profile')
    },
  })
}

export function useUploadAvatar() {
  const queryClient = useQueryClient()
  const setProfile = useAuthStore((s) => s.setProfile)

  return useMutation({
    mutationFn: async ({ file, userId }: { file: File; userId: string }) => {
      if (!file.type.startsWith('image/')) {
        throw new Error('Please choose an image file')
      }
      if (file.size > MAX_AVATAR_BYTES) {
        throw new Error(
          `That image is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.`,
        )
      }

      // Square-ish thumbnails are all we display, so keep the file small.
      const compressed = await compressImage(file, 512, 0.85)
      const { url } = await uploadAvatar(compressed, userId)

      const supabase = createClient()
      const { data, error } = await supabase
        .from('profiles')
        .update({ avatar_url: url })
        .eq('id', userId)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data
    },
    onSuccess: (profile) => {
      setProfile(profile)
      toast.success('Profile photo updated')
      queryClient.invalidateQueries({ queryKey: [TEAM_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Could not upload your photo')
    },
  })
}

export function useRemoveAvatar() {
  const queryClient = useQueryClient()
  const setProfile = useAuthStore((s) => s.setProfile)

  return useMutation({
    mutationFn: async (userId: string) => {
      await deleteAvatar(userId)

      const supabase = createClient()
      const { data, error } = await supabase
        .from('profiles')
        .update({ avatar_url: null })
        .eq('id', userId)
        .select()
        .single()

      if (error) throw new Error(error.message)
      return data
    },
    onSuccess: (profile) => {
      setProfile(profile)
      toast.success('Profile photo removed')
      queryClient.invalidateQueries({ queryKey: [TEAM_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Could not remove your photo')
    },
  })
}
