'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import {
  DAILY_LOG_PHOTO_BUCKET,
  deleteDailyLogPhoto,
  uploadDailyLogPhoto,
} from '@/lib/storage'
import { compressImage } from '@/utils/image-compress'
import { DAILY_LOGS_KEY } from '@/hooks/use-daily-logs'

export const DAILY_LOG_PHOTOS_KEY = 'daily-log-photos'

export interface DailyLogPhoto {
  id: string
  daily_log_id: string
  storage_path: string
  caption: string | null
  uploaded_by: string
  created_at: string
  url: string
}

export function useDailyLogPhotos(dailyLogId: string | null | undefined) {
  const supabase = createClient()

  return useQuery({
    queryKey: [DAILY_LOG_PHOTOS_KEY, dailyLogId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('daily_log_photos')
        .select('id, daily_log_id, storage_path, caption, uploaded_by, created_at')
        .eq('daily_log_id', dailyLogId as string)
        .order('created_at', { ascending: true })

      if (error) throw new Error(error.message)

      return (data ?? []).map((row) => {
        const { data: urlData } = supabase.storage
          .from(DAILY_LOG_PHOTO_BUCKET)
          .getPublicUrl(row.storage_path)

        return { ...row, url: urlData.publicUrl } satisfies DailyLogPhoto
      })
    },
    enabled: !!dailyLogId,
  })
}

export interface UploadDailyLogPhotosInput {
  files: File[]
  dailyLogId: string
  userId: string
}

export function useUploadDailyLogPhotos() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ files, dailyLogId, userId }: UploadDailyLogPhotosInput) => {
      const supabase = createClient()
      const failures: string[] = []
      let uploaded = 0

      for (const file of files) {
        try {
          const compressed = await compressImage(file)
          const result = await uploadDailyLogPhoto(compressed, dailyLogId, userId)

          const { error } = await supabase.from('daily_log_photos').insert({
            daily_log_id: dailyLogId,
            storage_path: result.path,
            uploaded_by: userId,
          })

          if (error) {
            await deleteDailyLogPhoto(result.path)
            throw new Error(error.message)
          }

          uploaded++
        } catch (err) {
          failures.push(err instanceof Error ? err.message : 'Upload failed')
        }
      }

      if (uploaded === 0) {
        throw new Error(failures[0] ?? 'Upload failed')
      }

      return { uploaded, failed: failures.length }
    },
    onSuccess: ({ uploaded, failed }, variables) => {
      toast.success(uploaded === 1 ? 'Photo added' : `${uploaded} photos added`)
      if (failed > 0) {
        toast.error(
          failed === 1 ? '1 photo could not be uploaded' : `${failed} photos could not be uploaded`,
        )
      }
      queryClient.invalidateQueries({ queryKey: [DAILY_LOG_PHOTOS_KEY, variables.dailyLogId] })
      queryClient.invalidateQueries({ queryKey: [DAILY_LOGS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to upload photos')
    },
  })
}

export interface DeleteDailyLogPhotoInput {
  photoId: string
  storagePath: string
  dailyLogId: string
}

export function useDeleteDailyLogPhoto() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ photoId, storagePath }: DeleteDailyLogPhotoInput) => {
      const supabase = createClient()
      const { error } = await supabase.from('daily_log_photos').delete().eq('id', photoId)
      if (error) throw new Error(error.message)

      // Best-effort: the row is gone either way, an orphaned object is harmless.
      await deleteDailyLogPhoto(storagePath)
    },
    onSuccess: (_data, variables) => {
      toast.success('Photo removed')
      queryClient.invalidateQueries({ queryKey: [DAILY_LOG_PHOTOS_KEY, variables.dailyLogId] })
      queryClient.invalidateQueries({ queryKey: [DAILY_LOGS_KEY] })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to remove photo')
    },
  })
}
