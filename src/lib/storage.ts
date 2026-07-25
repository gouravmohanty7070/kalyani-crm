import { createClient } from '@/lib/supabase/client'

/**
 * Storage RLS keys permissions off the first path segment, so the user id must
 * stay at the front of the object name.
 *
 * Throws with the underlying storage message: swallowing it made failed uploads
 * look like nothing happened at all.
 */
export async function uploadTaskPhoto(
  file: File,
  taskId: string,
  userId: string,
): Promise<{ path: string; url: string }> {
  const supabase = createClient()
  const ext = (file.name.split('.').pop() ?? 'jpg').toLowerCase()
  const unique = Math.random().toString(36).slice(2, 8)
  const fileName = `${userId}/${taskId}/${Date.now()}-${unique}.${ext}`

  const { data, error } = await supabase.storage
    .from('task-photos')
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'image/jpeg',
    })

  if (error) throw new Error(error.message)

  const { data: urlData } = supabase.storage
    .from('task-photos')
    .getPublicUrl(data.path)

  return { path: data.path, url: urlData.publicUrl }
}

export async function deleteTaskPhoto(path: string): Promise<boolean> {
  const supabase = createClient()
  const { error } = await supabase.storage.from('task-photos').remove([path])
  return !error
}

export function getPhotoUrl(bucket: string, path: string): string {
  const supabase = createClient()
  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}

export const DAILY_LOG_PHOTO_BUCKET = 'daily-log-photos'

/**
 * The storage RLS policy for this bucket keys deletion off the first path
 * segment, so the user id must stay at the front of the object name.
 */
export async function uploadDailyLogPhoto(
  file: File,
  dailyLogId: string,
  userId: string,
): Promise<{ path: string; url: string }> {
  const supabase = createClient()
  const ext = (file.name.split('.').pop() ?? 'jpg').toLowerCase()
  const unique = Math.random().toString(36).slice(2, 8)
  const fileName = `${userId}/${dailyLogId}/${Date.now()}-${unique}.${ext}`

  const { data, error } = await supabase.storage
    .from(DAILY_LOG_PHOTO_BUCKET)
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (error) throw new Error(error.message)

  const { data: urlData } = supabase.storage
    .from(DAILY_LOG_PHOTO_BUCKET)
    .getPublicUrl(data.path)

  return { path: data.path, url: urlData.publicUrl }
}

export async function deleteDailyLogPhoto(path: string): Promise<boolean> {
  const supabase = createClient()
  const { error } = await supabase.storage.from(DAILY_LOG_PHOTO_BUCKET).remove([path])
  return !error
}

export const AVATAR_BUCKET = 'avatars'

/**
 * Replaces the user's profile photo and returns its public URL.
 *
 * A fresh filename is used on every upload rather than overwriting a fixed one,
 * because the public URL is served from a CDN and would otherwise keep serving
 * the previous image. Older files in the user's folder are removed afterwards.
 */
export async function uploadAvatar(
  file: File,
  userId: string,
): Promise<{ path: string; url: string }> {
  const supabase = createClient()
  const ext = (file.name.split('.').pop() ?? 'jpg').toLowerCase()
  const path = `${userId}/${Date.now()}.${ext}`

  const { data: existing } = await supabase.storage.from(AVATAR_BUCKET).list(userId)

  const { data, error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || 'image/jpeg',
  })

  if (error) throw new Error(error.message)

  // Best effort tidy-up: a leftover file is harmless, a failed upload is not.
  const stale = (existing ?? [])
    .filter((f) => f.name !== data.path.split('/').pop())
    .map((f) => `${userId}/${f.name}`)
  if (stale.length > 0) {
    await supabase.storage.from(AVATAR_BUCKET).remove(stale)
  }

  const { data: urlData } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(data.path)
  return { path: data.path, url: urlData.publicUrl }
}

/** Removes every avatar file belonging to the user. */
export async function deleteAvatar(userId: string): Promise<void> {
  const supabase = createClient()
  const { data: files } = await supabase.storage.from(AVATAR_BUCKET).list(userId)
  const paths = (files ?? []).map((f) => `${userId}/${f.name}`)
  if (paths.length > 0) {
    await supabase.storage.from(AVATAR_BUCKET).remove(paths)
  }
}

export const PROJECT_DOCUMENT_BUCKET = 'project-documents'

/**
 * Documents live under the project id because the storage policies authorise on
 * the first path segment (`get_user_role_in_project(folder[1])`).
 */
export async function uploadProjectDocument(
  file: File,
  projectId: string,
): Promise<{ path: string }> {
  const supabase = createClient()
  const safeName = file.name.replace(/[^\w.\-]+/g, '_').slice(-120)
  const unique = Math.random().toString(36).slice(2, 8)
  const path = `${projectId}/${Date.now()}-${unique}-${safeName}`

  const { data, error } = await supabase.storage
    .from(PROJECT_DOCUMENT_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'application/octet-stream',
    })

  if (error) throw new Error(error.message)
  return { path: data.path }
}

export async function deleteProjectDocument(path: string): Promise<boolean> {
  const supabase = createClient()
  const { error } = await supabase.storage.from(PROJECT_DOCUMENT_BUCKET).remove([path])
  return !error
}

/** The bucket is private, so viewing/downloading needs a short-lived signed URL. */
export async function getProjectDocumentUrl(path: string, expiresInSeconds = 3600) {
  const supabase = createClient()
  const { data, error } = await supabase.storage
    .from(PROJECT_DOCUMENT_BUCKET)
    .createSignedUrl(path, expiresInSeconds)

  if (error) throw new Error(error.message)
  return data.signedUrl
}
