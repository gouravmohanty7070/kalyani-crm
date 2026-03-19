'use client'

import Link from 'next/link'
import { MapPin, Calendar, Users, Building2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { ProgressRing, ProgressBar } from '@/components/ui/ProgressRing'
import { formatDate, formatCurrency } from '@/lib/utils'
import type { Tables } from '@/types/database'

type ProjectCardItem = Tables<'projects'> & {
  blocks?: { id: string; progress_pct: number }[]
  project_members?: { id: string }[]
}

interface ProjectCardProps {
  project: ProjectCardItem
}

export function ProjectCard({ project }: ProjectCardProps) {
  const memberCount = project.project_members?.length ?? 0
  const blockCount = project.blocks?.length ?? 0

  return (
    <Link href={`/projects/${project.id}`} className="block">
      <Card hover padding="none" className="overflow-hidden">
        {/* Top accent bar based on status */}
        <div
          className={`h-1 w-full ${
            project.status === 'active'
              ? 'bg-blue-400'
              : project.status === 'completed'
                ? 'bg-green-400'
                : project.status === 'on_hold'
                  ? 'bg-orange-400'
                  : 'bg-purple-400'
          }`}
        />

        <div className="p-4">
          <CardHeader>
            <div className="min-w-0">
              <CardTitle className="truncate">{project.name}</CardTitle>
              {project.client_name && (
                <p className="mt-0.5 truncate text-xs text-stone-500">{project.client_name}</p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ProgressRing value={project.progress_pct} size={44} strokeWidth={4} />
            </div>
          </CardHeader>

          <CardContent className="mt-3">
            <div className="space-y-1.5">
              {project.location && (
                <div className="flex items-center gap-1.5 text-xs text-stone-500">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                  <span className="truncate">{project.location}</span>
                </div>
              )}
              {project.expected_end_date && (
                <div className="flex items-center gap-1.5 text-xs text-stone-500">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                  <span>Due {formatDate(project.expected_end_date)}</span>
                </div>
              )}
              {project.budget && (
                <div className="flex items-center gap-1.5 text-xs text-stone-500">
                  <span className="text-stone-400">₹</span>
                  <span>{formatCurrency(project.budget)}</span>
                </div>
              )}
            </div>

            {/* Progress bar */}
            <div className="mt-3">
              <ProgressBar value={project.progress_pct} showLabel size="sm" />
            </div>
          </CardContent>

          <CardFooter>
            <div className="flex items-center gap-3 text-xs text-stone-500">
              <span className="flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                {blockCount} block{blockCount !== 1 ? 's' : ''}
              </span>
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {memberCount} member{memberCount !== 1 ? 's' : ''}
              </span>
            </div>
            <StatusBadge status={project.status} dot />
          </CardFooter>
        </div>
      </Card>
    </Link>
  )
}
