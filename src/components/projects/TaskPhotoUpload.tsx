'use client'

import { useRef } from 'react'
import { Camera, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { useUploadTaskPhoto } from '@/hooks/use-task-photos'
import { useUser } from '@/hooks/use-user'

interface TaskPhotoUploadProps {
  taskId: string
}

export function TaskPhotoUpload({ taskId }: TaskPhotoUploadProps) {
  const { user } = useUser()
  const uploadPhoto = useUploadTaskPhoto(taskId)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleClick() {
    fileInputRef.current?.click()
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files?.length) return

    if (!user) {
      toast.error('Please sign in again to upload photos')
      return
    }

    // Sequential so a slow site connection doesn't fire many parallel uploads.
    for (const file of Array.from(files)) {
      try {
        await uploadPhoto.mutateAsync({ file, userId: user.id })
      } catch {
        // useUploadTaskPhoto surfaces the error via toast; stop after a failure
        // so the user isn't spammed with one toast per file.
        break
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <>
      <button
        onClick={handleClick}
        disabled={uploadPhoto.isPending}
        className="rounded p-1.5 text-muted transition-colors hover:bg-surface-input hover:text-primary disabled:opacity-60"
        aria-label="Add photo"
        title="Add photo"
      >
        {uploadPhoto.isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
        ) : (
          <Camera className="h-3.5 w-3.5" />
        )}
      </button>
      {/*
        No `capture` attribute: it forces the camera and hides the gallery on
        mobile, so users could not attach photos taken earlier.
      */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />
    </>
  )
}
