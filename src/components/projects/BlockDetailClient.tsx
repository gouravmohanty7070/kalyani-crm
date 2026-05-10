'use client'

import { useState } from 'react'
import { Plus, ArrowLeft } from 'lucide-react'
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

  // Live-update when any task in this block changes
  useRealtime({
    table: 'checklist_tasks',
    queryKeys: [['blocks', blockId], ['projects', projectId], ['projects']],
  })

  if (isLoading) {
    return (
      <div className="px-4 py-6 lg:px-6">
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
      <div className="px-4 py-6 lg:px-6">
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
          Failed to load block: {error?.message ?? 'Not found'}
        </div>
      </div>
    )
  }

  const milestones = [...block.milestones].sort((a, b) => a.sort_order - b.sort_order)

  return (
    <div className="px-4 py-6 lg:px-6">
      {/* Breadcrumb + header */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <Link href={`/projects/${projectId}`} className="flex items-center gap-1 hover:text-brand-500">
              <ArrowLeft className="h-3 w-3" />
              {projectName}
            </Link>
            <span>/</span>
            <span className="text-stone-700">{block.name}</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-stone-900">{block.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          <ProgressRing value={block.progress_pct} size={56} strokeWidth={5} />
          {canEdit && (
            <Button variant="outline" size="sm" onClick={() => setMilestoneModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Milestone
            </Button>
          )}
        </div>
      </div>

      {/* Milestones */}
      {milestones.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-stone-200 py-10 text-center">
          <p className="text-sm font-medium text-stone-500">No milestones yet</p>
          {canEdit && (
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setMilestoneModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Milestone
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {milestones.map((milestone) => (
            <MilestoneAccordion key={milestone.id} milestone={milestone} canEdit={canEdit} />
          ))}
        </div>
      )}

      {/* Add Milestone Modal */}
      <AddMilestoneModal
        isOpen={milestoneModalOpen}
        onClose={() => setMilestoneModalOpen(false)}
        blockId={blockId}
        nextSortOrder={milestones.length}
      />
    </div>
  )
}
