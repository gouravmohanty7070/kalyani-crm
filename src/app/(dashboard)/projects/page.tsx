'use client'

import { useState } from 'react'
import { Plus, Building2, SlidersHorizontal } from 'lucide-react'
import { useProjects } from '@/hooks/use-projects'
import { useUser } from '@/hooks/use-user'
import { useProjectsListRealtime } from '@/hooks/use-realtime'
import { canCreateProject } from '@/utils/permissions'
import { ProjectCard } from '@/components/projects/ProjectCard'
import { CreateProjectModal } from '@/components/projects/CreateProjectModal'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { CardSkeleton } from '@/components/ui/Skeleton'
import { Topbar } from '@/components/layout/Topbar'
import type { ProjectStatus } from '@/types/index'
import type { Tables } from '@/types/database'

type ProjectListItem = Tables<'projects'> & {
  blocks: { id: string; progress_pct: number }[]
  project_members: { id: string }[]
}

const STATUS_FILTERS: { label: string; value: ProjectStatus | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Planning', value: 'planning' },
  { label: 'On Hold', value: 'on_hold' },
  { label: 'Completed', value: 'completed' },
]

export default function ProjectsPage() {
  const { data: projects, isLoading: projectsLoading, error } = useProjects()
  const { role, isLoading: profileLoading, error: profileError } = useUser()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all')

  // Subscribe to projects table — invalidates the query cache on any change
  useProjectsListRealtime()

  // Treat the page as loading until both the projects query AND user profile are ready.
  // Without this, canCreateProject(null) fires before the role is known and the
  // "New Project" button flickers in late.
  const isLoading = projectsLoading || profileLoading

  const filtered = projects?.filter(
    (p) => statusFilter === 'all' || p.status === statusFilter,
  )

  const summary = {
    total: projects?.length ?? 0,
    active: projects?.filter((p) => p.status === 'active').length ?? 0,
    completed: projects?.filter((p) => p.status === 'completed').length ?? 0,
  }

  return (
    <>
      <Topbar title="Projects" />

      <div className="px-4 py-6 lg:px-6">
        {/* Summary KPIs */}
        {!isLoading && projects && projects.length > 0 && (
          <div className="mb-6 grid grid-cols-3 gap-3">
            {[
              { label: 'Total', value: summary.total, color: 'text-stone-900' },
              { label: 'Active', value: summary.active, color: 'text-blue-600' },
              { label: 'Completed', value: summary.completed, color: 'text-green-600' },
            ].map(({ label, value, color }) => (
              <div key={label} className="rounded-xl border border-stone-200 bg-white p-3 text-center shadow-card">
                <p className={`text-2xl font-bold tabular-nums ${color}`}>{value}</p>
                <p className="text-xs text-stone-500">{label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Header row */}
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-stone-700">
            {filtered?.length ?? 0} project{(filtered?.length ?? 0) !== 1 ? 's' : ''}
          </h2>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon-sm" aria-label="Filter">
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
            {canCreateProject(role) && (
              <Button size="sm" onClick={() => setIsModalOpen(true)}>
                <Plus className="h-4 w-4" />
                New Project
              </Button>
            )}
          </div>
        </div>

        {/* Status filter pills */}
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {STATUS_FILTERS.map(({ label, value }) => (
            <button
              key={value}
              onClick={() => setStatusFilter(value)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === value
                  ? 'bg-brand-500 text-white'
                  : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Profile error */}
        {profileError && (
          <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
            {profileError}
          </div>
        )}

        {/* Projects error */}
        {error && (
          <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
            Failed to load projects: {error.message}
          </div>
        )}

        {/* Loading skeletons */}
        {isLoading && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        )}

        {/* Empty state — only render once BOTH projects and profile are loaded */}
        {!isLoading && !error && (!filtered || filtered.length === 0) && (
          <EmptyState
            icon={<Building2 className="h-7 w-7" />}
            title={statusFilter !== 'all' ? 'No projects match this filter' : 'No projects yet'}
            description={
              statusFilter !== 'all'
                ? 'Try a different status filter.'
                : canCreateProject(role)
                  ? 'Create your first project to get started.'
                  : 'You have not been added to any projects yet. Ask your project owner to invite you.'
            }
            action={
              canCreateProject(role) && statusFilter === 'all' ? (
                <Button size="sm" onClick={() => setIsModalOpen(true)}>
                  <Plus className="h-4 w-4" />
                  New Project
                </Button>
              ) : undefined
            }
          />
        )}

        {/* Project grid */}
        {!isLoading && filtered && filtered.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(filtered as ProjectListItem[]).map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </div>

      <CreateProjectModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  )
}
