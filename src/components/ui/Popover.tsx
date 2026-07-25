'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

interface PopoverProps {
  /** Element the panel is positioned under. */
  anchorRef: React.RefObject<HTMLElement | null>
  open: boolean
  onClose: () => void
  children: React.ReactNode
  /** Desired width in px; shrinks to fit narrow screens. */
  width?: number
  className?: string
  /** Accessible label for the dialog surface. */
  label?: string
}

const VIEWPORT_MARGIN = 8

/**
 * Dropdown surface rendered in a portal.
 *
 * The topbar lives inside a scrolling `main` and uses a backdrop-filter, which
 * both clips absolutely-positioned children and traps them in a stacking
 * context. Portalling to <body> with fixed coordinates avoids the overlap and
 * clipping problems entirely.
 */
export function Popover({
  anchorRef,
  open,
  onClose,
  children,
  width = 360,
  className,
  label,
}: PopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  const [position, setPosition] = useState({ top: 0, left: 0, width })

  useEffect(() => setMounted(true), [])

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current
    if (!anchor) return

    const rect = anchor.getBoundingClientRect()
    const available = window.innerWidth - VIEWPORT_MARGIN * 2
    const panelWidth = Math.min(width, available)

    // Right-align with the anchor, then clamp inside the viewport.
    let left = rect.right - panelWidth
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, window.innerWidth - panelWidth - VIEWPORT_MARGIN))

    setPosition({ top: rect.bottom + 8, left, width: panelWidth })
  }, [anchorRef, width])

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()

    window.addEventListener('resize', updatePosition)
    // `true` captures scrolls from the inner scroll containers too.
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node
      if (panelRef.current?.contains(target)) return
      if (anchorRef.current?.contains(target)) return
      onClose()
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose, anchorRef])

  if (!mounted || !open) return null

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label={label}
      style={{ top: position.top, left: position.left, width: position.width }}
      className={cn(
        'fixed z-[100] max-h-[min(70vh,32rem)] overflow-hidden rounded-xl bg-surface-container shadow-card-lg inner-glow animate-fade-in',
        className,
      )}
    >
      {children}
    </div>,
    document.body,
  )
}
