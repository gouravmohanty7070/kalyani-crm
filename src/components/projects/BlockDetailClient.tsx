'use client'

import { useState, useMemo } from 'react'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useBlock } from '@/hooks/use-blocks'
import { useRealtime } from '@/hooks/use-realtime'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { Button } from '@/components/ui/Button'
import { CardSkeleton } from '@/components/ui/Skeleton'
import { MilestoneAccordion } from './MilestoneAccordion'
import { AddMilestoneModal } from './AddMilestoneModal'

interface BlockDetailClientProps {
  blockId: string
  projectId: string
  projectName: string
  canEdit: boolean
}

export function BlockDetailClient({ blockId, projectId, projectName, canEdit }: BlockDetailClientProps) {
  const { data: block, isLoading, error } = useBlock(blockId)
  const [milestoneModalOpen, setMilestoneModalOpen] = useState(false)

  const realtimeQueryKeys = useMemo(
    () => [['blocks', blockId], ['projects', projectId], ['projects']],
    [blockId, projectId],
  )

  useRealtime({
    table: 'checklist_tasks',
    queryKeys: realtimeQueryKeys,
  })

  if (isLoading) {
    return (
      <div className="px-4 py-6 lg:px-8">
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </div>
    )
  }

  if (error || !block) {
    return (
      <div className="px-4 py-6 lg:px-8">
        <div className="rounded-xl bg-error/10 p-4 text-sm text-status-delayed">
          Failed to load block: {error?.message ?? 'Not found'}
        </div>
      </div>
    )
  }

  const milestones = [...block.milestones].sort((a, b) => a.sort_order - b.sort_order)
  const nextMilestoneSortOrder = milestones.length > 0
    ? Math.max(...milestones.map((m) => m.sort_order ?? 0)) + 1
    : 0

  return (
    <div className="px-4 py-6 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-4 flex items-center gap-1.5 text-label text-text-muted">
        <Link href="/projects" className="hover:text-primary transition-colors">Projects</Link>
        <span>/</span>
        <Link href={`/projects/${projectId}`} className="hover:text-primary transition-colors">{projectName}</Link>
        <span>/</span>
        <span className="text-muted">{block.name}</span>
      </nav>

      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[1.75rem] font-semibold font-headline text-on-surface">{block.name}</h1>
          <p className="mt-1 text-sm text-muted">{milestones.length} milestones</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <ProgressRing value={block.progress_pct} size={52} strokeWidth={4.5} />
            <span className="hidden text-sm font-medium text-muted sm:block">Complete</span>
          </div>
          {canEdit && (
            <Button size="sm" onClick={() => setMilestoneModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Milestone
            </Button>
          )}
        </div>
      </div>

      {/* Milestones */}
      {milestones.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl bg-surface-container py-12 text-center inner-glow">
          <p className="text-sm font-medium text-on-surface">No milestones yet</p>
          {canEdit && (
            <Button size="sm" className="mt-3" onClick={() => setMilestoneModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Milestone
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {milestones.map((milestone) => (
            <MilestoneAccordion key={milestone.id} milestone={milestone} canEdit={canEdit} blockName={block.name} />
          ))}

          {canEdit && (
            <button
              onClick={() => setMilestoneModalOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[rgba(56,58,55,0.5)] py-4 text-sm font-medium text-text-muted transition-colors hover:border-primary hover:text-primary"
            >
              <Plus className="h-4 w-4" />
              Add Milestone
            </button>
          )}
        </div>
      )}

      <AddMilestoneModal
        isOpen={milestoneModalOpen}
        onClose={() => setMilestoneModalOpen(false)}
        blockId={blockId}
        nextSortOrder={nextMilestoneSortOrder}
      />
    </div>
  )
}
