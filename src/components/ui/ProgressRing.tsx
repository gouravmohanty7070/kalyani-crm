'use client'

import { cn } from '@/lib/utils'

interface ProgressRingProps {
  value: number
  size?: number
  strokeWidth?: number
  className?: string
  showLabel?: boolean
  labelClassName?: string
  color?: 'accent' | 'success' | 'warning' | 'danger' | 'brand'
}

const COLOR_MAP = {
  accent: '#597f6a',
  brand: '#4078c1',
  success: '#16a34a',
  warning: '#d97706',
  danger: '#dc2626',
} as const

const TRACK_COLOR = '#E8E4DF'

function getColor(value: number): keyof typeof COLOR_MAP {
  if (value >= 100) return 'success'
  if (value >= 60) return 'accent'
  if (value >= 30) return 'warning'
  return 'danger'
}

export function ProgressRing({
  value,
  size = 48,
  strokeWidth = 4,
  className,
  showLabel = true,
  labelClassName,
  color,
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const clampedValue = Math.min(100, Math.max(0, value))
  const offset = circumference - (clampedValue / 100) * circumference
  const resolvedColor = COLOR_MAP[color ?? getColor(clampedValue)]
  const fontSize = size < 40 ? '9px' : size < 56 ? '11px' : '13px'

  return (
    <div
      className={cn('relative flex items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        fill="none"
        aria-label={`${Math.round(clampedValue)}% complete`}
        role="img"
      >
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={TRACK_COLOR}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Progress */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={resolvedColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="progress-ring-circle transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      {showLabel && (
        <span
          className={cn('absolute font-bold text-text-primary tabular-nums', labelClassName)}
          style={{ fontSize }}
        >
          {Math.round(clampedValue)}%
        </span>
      )}
    </div>
  )
}

interface ProgressBarProps {
  value: number
  className?: string
  showLabel?: boolean
  size?: 'sm' | 'md'
  color?: keyof typeof COLOR_MAP
}

export function ProgressBar({
  value,
  className,
  showLabel = false,
  size = 'md',
  color,
}: ProgressBarProps) {
  const clampedValue = Math.min(100, Math.max(0, value))
  const resolvedColor = COLOR_MAP[color ?? getColor(clampedValue)]

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div
        className={cn(
          'flex-1 overflow-hidden rounded-full',
          size === 'sm' ? 'h-1.5' : 'h-2',
        )}
        style={{ backgroundColor: TRACK_COLOR }}
      >
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${clampedValue}%`, backgroundColor: resolvedColor }}
        />
      </div>
      {showLabel && (
        <span className="min-w-[3ch] text-right text-xs font-medium text-text-secondary tabular-nums">
          {Math.round(clampedValue)}%
        </span>
      )}
    </div>
  )
}
