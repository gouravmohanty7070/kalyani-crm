import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Topbar } from '@/components/layout/Topbar'
import { BlockDetailClient } from '@/components/projects/BlockDetailClient'

interface BlockDetailPageProps {
  params: Promise<{ id: string; blockId: string }>
}

export default async function BlockDetailPage({ params }: BlockDetailPageProps) {
  const { id: projectId, blockId } = await params
  const supabase = await createClient()

  // Minimal server-side fetch: project name for breadcrumb + user role for permissions.
  // The full block data is fetched client-side for interactivity + realtime.
  const [{ data: project }, { data: { user } }] = await Promise.all([
    (supabase as any)
      .from('projects')
      .select('id, name, project_members ( user_id, role )')
      .eq('id', projectId)
      .single(),
    supabase.auth.getUser(),
  ])

  if (!project) notFound()

  const members = (project.project_members ?? []) as { user_id: string; role: string }[]
  const myRole = user
    ? members.find((m) => m.user_id === user.id)?.role ?? null
    : null
  const canEdit = myRole === 'owner' || myRole === 'project_manager' || myRole === 'site_engineer'

  return (
    <>
      <Topbar title={project.name} />
      <BlockDetailClient
        blockId={blockId}
        projectId={projectId}
        projectName={project.name}
        canEdit={canEdit}
      />
    </>
  )
}
