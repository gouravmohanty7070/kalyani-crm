'use client'

import { useState } from 'react'
import { getInitials } from '@/lib/utils'
import { cn } from '@/lib/utils'

interface AvatarProps {
  name: string | null | undefined
  url?: string | null
  /** Rendered size in pixels. */
  size?: number
  className?: string
  /** Gold gradient instead of a flat surface, for the current user. */
  highlight?: boolean
}

/**
 * Profile photo with an initials fallback. Falls back automatically if the
 * image 404s, which can happen while a replaced photo is still cached.
 */
export function Avatar({ name, url, size = 36, className, highlight = false }: AvatarProps) {
  // Track which URL failed rather than a flag, so a newly uploaded photo is
  // attempted again instead of inheriting the previous failure.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const showImage = !!url && failedUrl !== url

  return (
    <span
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) }}
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold',
        highlight
          ? 'architectural-gradient text-background'
          : 'bg-surface-container-high text-on-surface',
        className,
      )}
    >
      {showImage ? (
        // Plain img: avatars are user-generated and change often, so the Next
        // image optimiser adds a round trip for no benefit at this size.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={name ? `${name}'s profile photo` : 'Profile photo'}
          width={size}
          height={size}
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <span aria-hidden="true">{getInitials(name ?? 'U')}</span>
      )}
    </span>
  )
}
