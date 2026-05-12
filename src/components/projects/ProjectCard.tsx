'use client'

import Link from 'next/link'
import { MapPin, ArrowRight, Users, Building2 } from 'lucide-react'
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
    <Link href={`/projects/${project.id}`} className="group block">
      <div className="rounded-xl bg-surface-container inner-glow transition-colors duration-200 hover:bg-surface-container-high">
        {/* Header row: progress ring + status badge */}
        <div className="flex items-start justify-between p-4 pb-0">
          <ProgressRing value={project.progress_pct} size={52} strokeWidth={4.5} />
          <StatusBadge status={project.status} dot />
        </div>

        {/* Body */}
        <div className="px-4 pb-4 pt-3">
          <h3 className="text-base font-semibold text-on-surface group-hover:text-primary transition-colors">
            {project.name}
          </h3>

          {project.location && (
            <div className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-text-muted" />
              <span className="truncate">{project.location}</span>
            </div>
          )}

          {/* Metadata */}
          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5">
            {project.client_name && (
              <div>
                <p className="text-label text-text-muted">Client</p>
                <p className="truncate text-sm text-on-surface">{project.client_name}</p>
              </div>
            )}
            {project.expected_end_date && (
              <div>
                <p className="text-label text-text-muted">Deadline</p>
                <p className="text-sm text-on-surface">{formatDate(project.expected_end_date)}</p>
              </div>
            )}
          </div>

          {/* Budget bar */}
          {project.budget != null && project.budget > 0 && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-label text-text-muted">Budget</span>
                <span className="font-medium text-on-surface">{formatCurrency(project.budget)}</span>
              </div>
              <ProgressBar value={project.progress_pct} size="sm" className="mt-1" />
            </div>
          )}

          {/* Footer */}
          <div className="mt-4 flex items-center justify-between border-t border-[rgba(56,58,55,0.5)] pt-3">
            <div className="flex items-center gap-3 text-xs text-text-muted">
              <span className="flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                {blockCount}
              </span>
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {memberCount}
              </span>
            </div>
            <span className="flex items-center gap-1 text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
              View Project <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}
