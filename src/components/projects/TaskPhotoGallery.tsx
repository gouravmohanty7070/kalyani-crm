'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useTaskPhotos, useDeleteTaskPhoto, type TaskPhoto } from '@/hooks/use-task-photos'
import { useUser } from '@/hooks/use-user'
import { Lightbox } from '@/components/ui/Lightbox'

interface TaskPhotoGalleryProps {
  taskId: string
}

export function TaskPhotoGallery({ taskId }: TaskPhotoGalleryProps) {
  const { data: photos } = useTaskPhotos(taskId)
  const deletePhoto = useDeleteTaskPhoto(taskId)
  const { user, role } = useUser()
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  if (!photos || photos.length === 0) return null

  // Storage RLS only lets a user delete files under their own folder, so the
  // uploader is the one who can remove a photo (leadership excepted).
  const canDeletePhoto = (photo: TaskPhoto) =>
    photo.uploaded_by === user?.id || role === 'owner' || role === 'project_manager'

  return (
    <>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {photos.map((photo, idx) => (
          <div key={photo.id} className="group relative">
            <button
              onClick={() => setLightboxIndex(idx)}
              className="block h-10 w-10 overflow-hidden rounded-lg transition-shadow hover:inner-glow"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt={photo.caption ?? 'Task photo'}
                className="h-full w-full object-cover"
              />
            </button>
            {canDeletePhoto(photo) && (
              <button
                onClick={() => deletePhoto.mutate({ photoId: photo.id, storagePath: photo.storage_path })}
                disabled={deletePhoto.isPending}
                className="absolute -right-1 -top-1 hidden h-4 w-4 items-center justify-center rounded-full bg-error text-background group-hover:flex"
                aria-label="Delete photo"
              >
                <Trash2 className="h-2.5 w-2.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {lightboxIndex !== null && (
        <Lightbox
          images={photos.map((p) => ({
            url: p.url,
            caption: p.caption,
            uploaderName: p.uploader_name,
            createdAt: p.created_at,
          }))}
          currentIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
        />
      )}
    </>
  )
}
