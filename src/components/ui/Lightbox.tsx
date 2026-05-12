'use client'

import { useEffect, useCallback } from 'react'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatDate } from '@/lib/utils'

interface LightboxImage {
  url: string
  caption?: string | null
  uploaderName?: string | null
  createdAt?: string
}

interface LightboxProps {
  images: LightboxImage[]
  currentIndex: number
  onClose: () => void
  onNavigate: (index: number) => void
}

export function Lightbox({ images, currentIndex, onClose, onNavigate }: LightboxProps) {
  const image = images[currentIndex]
  const hasPrev = currentIndex > 0
  const hasNext = currentIndex < images.length - 1

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft' && hasPrev) onNavigate(currentIndex - 1)
      if (e.key === 'ArrowRight' && hasNext) onNavigate(currentIndex + 1)
    },
    [onClose, onNavigate, currentIndex, hasPrev, hasNext],
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [handleKeyDown])

  if (!image) return null

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      {/* Dark navy overlay */}
      <div className="absolute inset-0 bg-surface-container/95 backdrop-blur-sm" />

      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute right-4 top-4 z-10 rounded-full bg-on-surface/10 p-2 text-on-surface transition-colors hover:bg-on-surface/20"
        aria-label="Close"
      >
        <X className="h-5 w-5" />
      </button>

      {/* Navigation — prev */}
      {hasPrev && (
        <button
          onClick={(e) => { e.stopPropagation(); onNavigate(currentIndex - 1) }}
          className="absolute left-4 z-10 rounded-full bg-on-surface/10 p-2 text-on-surface transition-colors hover:bg-on-surface/20"
          aria-label="Previous"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}

      {/* Navigation — next */}
      {hasNext && (
        <button
          onClick={(e) => { e.stopPropagation(); onNavigate(currentIndex + 1) }}
          className="absolute right-4 z-10 rounded-full bg-on-surface/10 p-2 text-on-surface transition-colors hover:bg-on-surface/20"
          aria-label="Next"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      )}

      {/* Image + metadata */}
      <div
        className="relative z-10 flex max-h-[90vh] max-w-[90vw] flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.url}
          alt={image.caption ?? 'Task photo'}
          className="max-h-[80vh] max-w-full rounded-lg object-contain"
        />

        {/* Metadata */}
        <div className="mt-3 text-center">
          {image.caption && (
            <p className="text-sm text-on-surface">{image.caption}</p>
          )}
          <p className="mt-1 text-xs text-muted">
            {image.uploaderName && <span>Uploaded by {image.uploaderName}</span>}
            {image.uploaderName && image.createdAt && <span> &middot; </span>}
            {image.createdAt && <span>{formatDate(image.createdAt, 'dd MMM yyyy, HH:mm')}</span>}
          </p>
          {images.length > 1 && (
            <p className="mt-1 text-xs text-text-muted">
              {currentIndex + 1} / {images.length}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
