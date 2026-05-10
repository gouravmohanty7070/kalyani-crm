import { createClient } from '@/lib/supabase/client'

export async function uploadTaskPhoto(
  file: File,
  taskId: string,
  userId: string,
): Promise<{ path: string; url: string } | null> {
  const supabase = createClient()
  const ext = file.name.split('.').pop() ?? 'jpg'
  const fileName = `${userId}/${taskId}/${Date.now()}.${ext}`

  const { data, error } = await supabase.storage
    .from('task-photos')
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (error) {
    console.error('Upload error:', error)
    return null
  }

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
