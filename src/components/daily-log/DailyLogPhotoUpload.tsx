'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, ImageOff, Loader2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Lightbox } from '@/components/ui/Lightbox'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  useDailyLogPhotos,
  useDeleteDailyLogPhoto,
  useUploadDailyLogPhotos,
} from '@/hooks/use-daily-log-photos'
import { useUser } from '@/hooks/use-user'

interface DailyLogPhotoUploadProps {
  /** Null while the log has not been saved yet — see `ensureDailyLogId`. */
  dailyLogId: string | null
  /** Saves a draft on demand and returns its id, so photos have a row to hang off. */
  ensureDailyLogId?: () => Promise<string | null>
  canUpload?: boolean
  /** userId -> full name, used for the lightbox caption. */
  names?: Record<string, string>
}

export function DailyLogPhotoUpload({
  dailyLogId,
  ensureDailyLogId,
  canUpload = true,
  names,
}: DailyLogPhotoUploadProps) {
  const { user } = useUser()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Tracked separately from the prop so a just-saved draft id is usable
  // immediately, before the parent re-renders with it.
  const [activeLogId, setActiveLogId] = useState<string | null>(dailyLogId)
  const [isPreparing, setIsPreparing] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  // The file picker's change event fires long after the click, so the handler
  // reads the id from a ref rather than a captured render value.
  const activeLogIdRef = useRef<string | null>(dailyLogId)

  function rememberLogId(id: string) {
    activeLogIdRef.current = id
    setActiveLogId(id)
  }

  useEffect(() => {
    if (dailyLogId) {
      activeLogIdRef.current = dailyLogId
      setActiveLogId(dailyLogId)
    }
  }, [dailyLogId])

  const { data: photos, isLoading } = useDailyLogPhotos(activeLogId)
  const uploadPhotos = useUploadDailyLogPhotos()
  const deletePhoto = useDeleteDailyLogPhoto()

  const isBusy = isPreparing || uploadPhotos.isPending

  async function handleAddClick() {
    if (!user) {
      toast.error('You need to be signed in to add photos.')
      return
    }

    if (activeLogIdRef.current) {
      fileInputRef.current?.click()
      return
    }

    if (!ensureDailyLogId) return

    setIsPreparing(true)
    toast('Saving your log as a draft first so photos can be attached…')

    try {
      const savedId = await ensureDailyLogId()
      if (!savedId) return

      rememberLogId(savedId)
      toast.success('Draft saved — now choose your photos')
      fileInputRef.current?.click()
    } finally {
      setIsPreparing(false)
    }
  }

  function handleFilesSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? [])
    event.target.value = ''

    if (selected.length === 0) return

    const logId = activeLogIdRef.current
    if (!user || !logId) {
      toast.error('Save the log before adding photos.')
      return
    }

    const images = selected.filter((file) => file.type.startsWith('image/'))
    if (images.length < selected.length) {
      toast.error('Only image files can be attached.')
    }
    if (images.length === 0) return

    uploadPhotos.mutate({ files: images, dailyLogId: logId, userId: user.id })
  }

  const hasPhotos = !!photos && photos.length > 0

  return (
    <div className="rounded-xl bg-surface-container p-5 inner-glow">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-label text-muted">
          Site Photos
          {hasPhotos && <span className="ml-1.5 text-primary">({photos.length})</span>}
        </h3>
        {canUpload && (
          <Button variant="outline" onClick={handleAddClick} isLoading={isBusy}>
            <Camera className="h-4 w-4" /> Add Photos
          </Button>
        )}
      </div>

      {canUpload && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleFilesSelected}
        />
      )}

      {isLoading ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          <Skeleton className="aspect-square rounded-lg" />
          <Skeleton className="aspect-square rounded-lg" />
          <Skeleton className="aspect-square rounded-lg" />
        </div>
      ) : hasPhotos ? (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((photo, index) => (
            <div
              key={photo.id}
              className="group relative aspect-square overflow-hidden rounded-lg bg-surface-container-high"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(index)}
                className="h-full w-full"
                aria-label="View photo"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption ?? 'Daily log site photo'}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
              </button>
              {user?.id === photo.uploaded_by && (
                <button
                  type="button"
                  onClick={() =>
                    deletePhoto.mutate({
                      photoId: photo.id,
                      storagePath: photo.storage_path,
                      dailyLogId: photo.daily_log_id,
                    })
                  }
                  disabled={deletePhoto.isPending}
                  className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full bg-background/70 text-on-surface transition-colors hover:bg-error hover:text-background disabled:opacity-50"
                  aria-label="Remove photo"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}

          {uploadPhotos.isPending && (
            <div className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg bg-surface-container-high">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
              <span className="text-[0.65rem] text-muted">Uploading…</span>
            </div>
          )}
        </div>
      ) : uploadPhotos.isPending ? (
        <div className="flex items-center gap-2 rounded-lg bg-surface-container-high p-4">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span className="text-sm text-muted">Compressing and uploading…</span>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-lg bg-surface-container-high p-4">
          <ImageOff className="h-4 w-4 shrink-0 text-muted" />
          <p className="text-sm text-muted">
            {canUpload
              ? 'No photos yet. Attach site photos so reviewers can see today’s progress.'
              : 'No photos were attached to this log.'}
          </p>
        </div>
      )}

      {lightboxIndex !== null && photos && (
        <Lightbox
          images={photos.map((photo) => ({
            url: photo.url,
            caption: photo.caption,
            uploaderName: names?.[photo.uploaded_by] ?? null,
            createdAt: photo.created_at,
          }))}
          currentIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
        />
      )}
    </div>
  )
}
