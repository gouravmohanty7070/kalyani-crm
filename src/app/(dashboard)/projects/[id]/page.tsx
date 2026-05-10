import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Topbar } from '@/components/layout/Topbar'
import { StatusBadge } from '@/components/ui/Badge'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { Card } from '@/components/ui/Card'
import { ProjectActions } from '@/components/projects/ProjectActions'
import { TeamSection } from '@/components/projects/TeamSection'
import { formatDate, formatCurrency } from '@/lib/utils'
import { MapPin, Calendar, Users, Building2 } from 'lucide-react'
import Link from 'next/link'
import type { Tables, Enums } from '@/types/database'
import type { ProjectForEdit } from '@/components/projects/EditProjectModal'

interface MilestoneRow {
  id: string
  status: Enums<'milestone_status'>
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

export default async function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const { id } = await params
  const supabase = await createClient()

  const [{ data: { user } }, { data: rawProject, error }] = await Promise.all([
    supabase.auth.getUser(),
    (supabase as any)
      .from('projects')
      .select(
        `id, name, location, client_name, start_date, expected_end_date, budget, status, progress_pct,
         blocks (id, name, sort_order, progress_pct, project_id, created_at, updated_at,
           milestones (id, status)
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

  // Determine the current user's role in this project
  const myMembership = user
    ? members.find((m) => m.user_id === user.id || m.profile?.id === user.id)
    : null
  const userProjectRole = myMembership?.role ?? null

  // Shape the project for client components (serialisable plain object)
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

  return (
    <>
      <Topbar title={project.name} />

      <div className="px-4 py-6 lg:px-6">
        {/* Project header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-stone-900">{project.name}</h1>
              <StatusBadge status={project.status} dot />
            </div>
            {project.client_name && (
              <p className="mt-1 text-sm text-stone-500">Client: {project.client_name}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <ProgressRing value={project.progress_pct} size={56} strokeWidth={5} />
            <ProjectActions
              project={projectForEdit}
              userProjectRole={userProjectRole}
              blockCount={blocks.length}
            />
          </div>
        </div>

        {/* Meta info */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {project.location && (
            <div className="flex items-center gap-2 rounded-lg bg-white p-3 text-sm shadow-card">
              <MapPin className="h-4 w-4 shrink-0 text-stone-400" />
              <span className="truncate text-stone-700">{project.location}</span>
            </div>
          )}
          {project.expected_end_date && (
            <div className="flex items-center gap-2 rounded-lg bg-white p-3 text-sm shadow-card">
              <Calendar className="h-4 w-4 shrink-0 text-stone-400" />
              <span className="text-stone-700">{formatDate(project.expected_end_date)}</span>
            </div>
          )}
          {project.budget != null && (
            <div className="flex items-center gap-2 rounded-lg bg-white p-3 text-sm shadow-card">
              <span className="text-stone-700">{formatCurrency(project.budget)}</span>
            </div>
          )}
          <div className="flex items-center gap-2 rounded-lg bg-white p-3 text-sm shadow-card">
            <Users className="h-4 w-4 shrink-0 text-stone-400" />
            <span className="text-stone-700">{members.length} members</span>
          </div>
        </div>

        {/* Blocks */}
        <div className="mb-8">
          <h2 className="mb-3 text-sm font-semibold text-stone-700">Blocks ({blocks.length})</h2>

          {blocks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-200 py-10 text-center">
              <Building2 className="mb-2 h-8 w-8 text-stone-300" />
              <p className="text-sm font-medium text-stone-500">No blocks yet</p>
              <p className="mt-1 text-xs text-stone-400">
                Use the &quot;Add Block&quot; button above to get started.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {blocks.map((block) => {
                const totalMilestones = block.milestones?.length ?? 0
                const completedMilestones =
                  block.milestones?.filter((m) => m.status === 'completed').length ?? 0

                return (
                  <Link key={block.id} href={`/projects/${id}/blocks/${block.id}`} className="block">
                    <Card hover padding="md" className="flex items-center gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-sm font-bold text-brand-600">
                        {block.name.replace('Block ', '')}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-stone-900">{block.name}</p>
                        <p className="text-xs text-stone-500">
                          {completedMilestones}/{totalMilestones} milestones
                        </p>
                      </div>
                      <ProgressRing value={block.progress_pct} size={40} strokeWidth={3.5} />
                    </Card>
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        {/* Team — interactive client component with add/remove/role-change */}
        <TeamSection projectId={id} userProjectRole={userProjectRole} />
      </div>
    </>
  )
}
