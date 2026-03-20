'use client'

import { cn } from '@/lib/utils'

interface ProgressRingProps {
  value: number
  size?: number
  strokeWidth?: number
  className?: string
  showLabel?: boolean
  labelClassName?: string
  color?: 'brand' | 'success' | 'warning' | 'danger'
}

const COLOR_MAP = {
  brand: '#f97316',
  success: '#22c55e',
  warning: '#eab308',
  danger: '#ef4444',
} as const

function getColor(value: number): keyof typeof COLOR_MAP {
  if (value >= 100) return 'success'
  if (value >= 60) return 'brand'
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
          stroke="#e7e5e4"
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
          className={cn('absolute font-semibold text-stone-700 tabular-nums', labelClassName)}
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
          'flex-1 overflow-hidden rounded-full bg-stone-200',
          size === 'sm' ? 'h-1.5' : 'h-2',
        )}
      >
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${clampedValue}%`, backgroundColor: resolvedColor }}
        />
      </div>
      {showLabel && (
        <span className="min-w-[3ch] text-right text-xs font-medium text-stone-600 tabular-nums">
          {Math.round(clampedValue)}%
        </span>
      )}
    </div>
  )
}
