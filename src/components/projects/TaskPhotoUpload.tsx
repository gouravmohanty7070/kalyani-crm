'use client'

import { useRef } from 'react'
import { Camera, Loader2 } from 'lucide-react'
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
    if (!files?.length || !user) return

    for (let i = 0; i < files.length; i++) {
      await uploadPhoto.mutateAsync({ file: files[i], userId: user.id })
    }

    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <>
      <button
        onClick={handleClick}
        disabled={uploadPhoto.isPending}
        className="rounded p-1 text-text-muted transition-colors hover:bg-surface-input hover:text-text-primary"
        aria-label="Upload photo"
        title="Upload photo"
      >
        {uploadPhoto.isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Camera className="h-3.5 w-3.5" />
        )}
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />
    </>
  )
}
