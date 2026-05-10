'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface KPICardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: ReactNode
  color?: 'brand' | 'green' | 'red' | 'yellow' | 'blue' | 'stone'
}

const COLOR_MAP: Record<string, { bg: string; text: string }> = {
  brand: { bg: 'bg-brand-50', text: 'text-brand-600' },
  green: { bg: 'bg-green-50', text: 'text-green-600' },
  red: { bg: 'bg-red-50', text: 'text-red-600' },
  yellow: { bg: 'bg-yellow-50', text: 'text-yellow-600' },
  blue: { bg: 'bg-blue-50', text: 'text-blue-600' },
  stone: { bg: 'bg-stone-50', text: 'text-stone-500' },
}

export function KPICard({ title, value, subtitle, icon, color = 'brand' }: KPICardProps) {
  const c = COLOR_MAP[color] ?? COLOR_MAP.brand

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-stone-500">{title}</p>
          <p className="mt-1 text-2xl font-bold text-stone-900">{value}</p>
          {subtitle && <p className="mt-0.5 text-xs text-stone-400">{subtitle}</p>}
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', c.bg)}>
          <span className={c.text}>{icon}</span>
        </div>
      </div>
    </div>
  )
}
