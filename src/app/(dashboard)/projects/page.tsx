'use client'

import { useState } from 'react'
import { Plus, Building2 } from 'lucide-react'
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
  { label: 'All Projects', value: 'all' },
  { label: 'Active', value: 'active' },
  { label: 'Completed', value: 'completed' },
  { label: 'On Hold', value: 'on_hold' },
  { label: 'Planning', value: 'planning' },
]

export default function ProjectsPage() {
  const { data: projects, isLoading: projectsLoading, error } = useProjects()
  const { role, isLoading: profileLoading, error: profileError } = useUser()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all')

  useProjectsListRealtime()

  const isLoading = projectsLoading || profileLoading

  const filtered = projects?.filter(
    (p) => statusFilter === 'all' || p.status === statusFilter,
  )

  return (
    <>
      <Topbar title="Projects" />

      <div className="px-4 py-6 lg:px-8">
        {/* Page header */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-headline font-semibold text-on-surface">Project Portfolio</h2>
            <p className="mt-1 text-sm text-muted">
              {projects?.length ?? 0} project{(projects?.length ?? 0) !== 1 ? 's' : ''} across your portfolio
            </p>
          </div>
          {canCreateProject(role) && (
            <Button onClick={() => setIsModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add New Project
            </Button>
          )}
        </div>

        {/* Filter tabs — underline style */}
        <div className="mb-6 flex gap-1 overflow-x-auto border-b border-[rgba(56,58,55,0.5)] no-scrollbar">
          {STATUS_FILTERS.map(({ label, value }) => (
            <button
              key={value}
              onClick={() => setStatusFilter(value)}
              className={`relative shrink-0 px-4 py-2.5 text-sm font-medium transition-colors ${
                statusFilter === value
                  ? 'text-primary'
                  : 'text-text-muted hover:text-muted'
              }`}
            >
              {label}
              {statusFilter === value && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full architectural-gradient" />
              )}
            </button>
          ))}
        </div>

        {/* Profile error */}
        {profileError && (
          <div className="mb-4 rounded-xl bg-error/10 p-4 text-sm text-status-delayed">
            {profileError}
          </div>
        )}

        {/* Projects error */}
        {error && (
          <div className="mb-4 rounded-xl bg-error/10 p-4 text-sm text-status-delayed">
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

        {/* Empty state */}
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
                <Button onClick={() => setIsModalOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Add New Project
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
