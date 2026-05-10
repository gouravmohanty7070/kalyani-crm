'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { uploadTaskPhoto, deleteTaskPhoto } from '@/lib/storage'
import { compressImage } from '@/utils/image-compress'

export const TASK_PHOTOS_KEY = 'task-photos'

export interface TaskPhoto {
  id: string
  task_id: string
  storage_path: string
  caption: string | null
  uploaded_by: string
  created_at: string
  url: string
  uploader_name: string | null
}

export function useTaskPhotos(taskId: string) {
  const supabase = createClient()

  return useQuery({
    queryKey: [TASK_PHOTOS_KEY, taskId],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('task_photos')
        .select('id, task_id, storage_path, caption, uploaded_by, created_at')
        .eq('task_id', taskId)
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)

      const photos: TaskPhoto[] = (data ?? []).map((row: any) => {
        const { data: urlData } = supabase.storage
          .from('task-photos')
          .getPublicUrl(row.storage_path)

        return {
          ...row,
          url: urlData.publicUrl,
          uploader_name: null,
        }
      })

      return photos
    },
    enabled: !!taskId,
  })
}

export function useUploadTaskPhoto(taskId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      file,
      userId,
      caption,
    }: {
      file: File
      userId: string
      caption?: string
    }) => {
      const compressed = await compressImage(file)
      const result = await uploadTaskPhoto(compressed, taskId, userId)
      if (!result) throw new Error('Failed to upload photo')

      const supabase = createClient()
      const { error } = await (supabase as any)
        .from('task_photos')
        .insert({
          task_id: taskId,
          storage_path: result.path,
          caption: caption || null,
          uploaded_by: userId,
        })

      if (error) {
        await deleteTaskPhoto(result.path)
        throw new Error(error.message)
      }

      return result
    },
    onSuccess: () => {
      toast.success('Photo uploaded')
      queryClient.invalidateQueries({ queryKey: [TASK_PHOTOS_KEY, taskId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    },
  })
}

export function useDeleteTaskPhoto(taskId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      photoId,
      storagePath,
    }: {
      photoId: string
      storagePath: string
    }) => {
      await deleteTaskPhoto(storagePath)

      const supabase = createClient()
      const { error } = await (supabase as any)
        .from('task_photos')
        .delete()
        .eq('id', photoId)

      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      toast.success('Photo deleted')
      queryClient.invalidateQueries({ queryKey: [TASK_PHOTOS_KEY, taskId] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to delete photo')
    },
  })
}
