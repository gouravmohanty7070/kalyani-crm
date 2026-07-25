import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Topbar } from '@/components/layout/Topbar'
import { StatusBadge } from '@/components/ui/Badge'
import { ProgressRing, ProgressBar } from '@/components/ui/ProgressRing'
import { ProjectActions } from '@/components/projects/ProjectActions'
import { TeamSection } from '@/components/projects/TeamSection'
import { DocumentsSection } from '@/components/projects/DocumentsSection'
import { formatDate, formatCurrency } from '@/lib/utils'
import { MapPin, Building2, Users, Calendar, Clock, IndianRupee, Layers } from 'lucide-react'
import Link from 'next/link'
import type { Tables, Enums } from '@/types/database'
import type { ProjectForEdit } from '@/components/projects/EditProjectModal'

interface MilestoneRow {
  id: string
  name: string
  status: Enums<'milestone_status'>
  progress_pct: number
}

interface BlockRow extends Tables<'blocks'> {
  milestones: MilestoneRow[]
}

interface MemberRow {
  id: string
  role: Enums<'user_role'>
  user_id: string
  profile: { id: string; full_name: string; avatar_url: string | null } | null
}

interface ProjectDetailPageProps {
  params: Promise<{ id: string }>
}

function daysRemaining(endDate: string | null): { value: number; label: string; color: string } | null {
  if (!endDate) return null
  const diff = Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (diff < 0) return { value: Math.abs(diff), label: `${Math.abs(diff)} Days Overdue`, color: 'text-status-delayed' }
  if (diff <= 7) return { value: diff, label: `${diff} Days Left`, color: 'text-status-on-hold' }
  return { value: diff, label: `${diff} Days Remaining`, color: 'text-status-active' }
}

export default async function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const { id } = await params
  const supabase = await createClient()

  const [{ data: { user } }, { data: rawProject, error }] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('projects')
      .select(
        `id, name, location, client_name, start_date, expected_end_date, budget, status, progress_pct,
         blocks (id, name, sort_order, progress_pct, project_id, created_at, updated_at,
           milestones (id, name, status, progress_pct)
         ),
         project_members (id, role, user_id,
           profile:profiles (id, full_name, avatar_url)
         )`,
      )
      .eq('id', id)
      .single(),
  ])

  if (error || !rawProject) notFound()

  const project = rawProject as Tables<'projects'> & {
    blocks: BlockRow[]
    project_members: MemberRow[]
  }

  const blocks = [...(project.blocks ?? [])].sort((a, b) => a.sort_order - b.sort_order)
  const members = project.project_members ?? []

  const myMembership = user
    ? members.find((m) => m.user_id === user.id || m.profile?.id === user.id)
    : null
  const userProjectRole = myMembership?.role ?? null

  const projectForEdit: ProjectForEdit = {
    id: project.id,
    name: project.name,
    location: project.location ?? null,
    client_name: project.client_name ?? null,
    start_date: project.start_date ?? null,
    expected_end_date: project.expected_end_date ?? null,
    budget: project.budget ?? null,
    status: project.status as ProjectForEdit['status'],
  }

  const timeline = daysRemaining(project.expected_end_date)
  const activeBlocks = blocks.filter((b) => b.progress_pct > 0 && b.progress_pct < 100).length

  return (
    <>
      <Topbar title="Project Details" />

      <div className="px-4 py-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="mb-4 flex items-center gap-1.5 text-label text-muted">
          <Link href="/projects" className="hover:text-primary transition-colors">Projects</Link>
          <span>/</span>
          <span className="text-muted">{project.name}</span>
        </nav>

        {/* Project header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[1.75rem] font-headline font-semibold text-on-surface">{project.name}</h1>
              <StatusBadge status={project.status} dot />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-muted">
              {project.location && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-muted" />
                  {project.location}
                </span>
              )}
              {project.client_name && (
                <span className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-muted" />
                  {project.client_name}
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <ProjectActions
              project={projectForEdit}
              userProjectRole={userProjectRole}
              blockCount={blocks.length}
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {/* Progress */}
          <div className="rounded-xl bg-surface-container p-4 inner-glow">
            <p className="text-label text-muted">Progress</p>
            <div className="mt-2 flex items-end gap-3">
              <span className="text-2xl font-bold text-on-surface">{Math.round(project.progress_pct)}%</span>
              <ProgressRing value={project.progress_pct} size={36} strokeWidth={3.5} showLabel={false} />
            </div>
            <ProgressBar value={project.progress_pct} size="sm" className="mt-2" />
          </div>

          {/* Timeline */}
          <div className="rounded-xl bg-surface-container p-4 inner-glow">
            <p className="text-label text-muted">Timeline</p>
            {timeline ? (
              <>
                <p className={`mt-2 text-2xl font-bold ${timeline.color}`}>{timeline.value}</p>
                <p className="mt-0.5 text-xs text-muted">{timeline.label}</p>
              </>
            ) : (
              <p className="mt-2 text-2xl font-bold text-on-surface">—</p>
            )}
          </div>

          {/* Budget */}
          <div className="rounded-xl bg-surface-container p-4 inner-glow">
            <p className="text-label text-muted">Budget</p>
            <p className="mt-2 text-2xl font-bold text-on-surface">
              {project.budget != null ? formatCurrency(project.budget) : '—'}
            </p>
            {project.budget != null && (
              <p className="mt-0.5 text-xs text-muted">Allocated</p>
            )}
          </div>

          {/* Scale */}
          <div className="rounded-xl bg-surface-container p-4 inner-glow">
            <p className="text-label text-muted">Scale</p>
            <p className="mt-2 text-2xl font-bold text-on-surface">{blocks.length}</p>
            <p className="mt-0.5 text-xs text-muted">
              {activeBlocks > 0 ? `${activeBlocks} active` : 'blocks'} &middot; {members.length} members
            </p>
          </div>
        </div>

        {/* Tab header */}
        <div className="mb-5 border-b border-[rgba(56,58,55,0.5)]">
          <button className="relative px-4 py-2.5 text-sm font-medium text-primary">
            Blocks & Milestones
            <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full architectural-gradient" />
          </button>
        </div>

        {/* Blocks */}
        <div className="mb-10">
          {blocks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl bg-surface-container py-12 text-center inner-glow">
              <Building2 className="mb-2 h-8 w-8 text-muted" />
              <p className="text-sm font-medium text-on-surface">No blocks yet</p>
              <p className="mt-1 text-xs text-muted">
                Use the &quot;Add Block&quot; button above to get started.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {blocks.map((block) => {
                const totalMilestones = block.milestones?.length ?? 0
                const completedMilestones =
                  block.milestones?.filter((m) => m.status === 'completed').length ?? 0
                const previewMilestones = (block.milestones ?? []).slice(0, 4)

                return (
                  <Link key={block.id} href={`/projects/${id}/blocks/${block.id}`} className="group block">
                    <div className="overflow-hidden rounded-xl bg-surface-container inner-glow transition-colors hover:bg-surface-container-high">
                      {/* Block header strip */}
                      <div className="flex items-center justify-between bg-surface-container-high px-4 py-3">
                        <div>
                          <p className="font-semibold text-on-surface">{block.name}</p>
                          <p className="text-[11px] text-muted">{totalMilestones} milestones</p>
                        </div>
                        <ProgressRing
                          value={block.progress_pct}
                          size={36}
                          strokeWidth={3}
                          labelClassName="text-on-surface"
                          color="accent"
                        />
                      </div>

                      {/* Milestone preview */}
                      <div className="px-4 py-3">
                        {previewMilestones.length > 0 ? (
                          <ul className="space-y-2">
                            {previewMilestones.map((ms) => (
                              <li key={ms.id} className="flex items-center gap-2 text-sm">
                                <span
                                  className={`h-2 w-2 shrink-0 rounded-full ${
                                    ms.status === 'completed'
                                      ? 'bg-status-completed'
                                      : ms.status === 'ongoing'
                                        ? 'bg-primary'
                                        : 'bg-surface-container-higher'
                                  }`}
                                />
                                <span className="min-w-0 flex-1 truncate text-on-surface">{ms.name}</span>
                                <span className="shrink-0 text-xs text-muted">{Math.round(ms.progress_pct)}%</span>
                              </li>
                            ))}
                            {totalMilestones > 4 && (
                              <li className="text-xs text-muted">+{totalMilestones - 4} more</li>
                            )}
                          </ul>
                        ) : (
                          <p className="text-xs text-muted">No milestones</p>
                        )}
                      </div>

                      {/* Bottom progress bar */}
                      <div className="px-4 pb-3">
                        <div className="flex items-center justify-between text-xs text-muted">
                          <span>{completedMilestones}/{totalMilestones} complete</span>
                          <span className="font-medium text-on-surface">{Math.round(block.progress_pct)}%</span>
                        </div>
                        <ProgressBar value={block.progress_pct} size="sm" className="mt-1" />
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        {/* Documents */}
        <div className="mb-10">
          <DocumentsSection projectId={id} userProjectRole={userProjectRole} />
        </div>

        {/* Team Section */}
        <div>
          <h2 className="mb-4 text-lg font-semibold text-on-surface">Project Personnel</h2>
          <TeamSection projectId={id} userProjectRole={userProjectRole} />
        </div>
      </div>
    </>
  )
}
