'use client'

import { useCallback, useMemo, useState } from 'react'
import { Plus, GripVertical } from 'lucide-react'
import Link from 'next/link'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { useBlock } from '@/hooks/use-blocks'
import { useRealtime } from '@/hooks/use-realtime'
import { useReorderMilestones } from '@/hooks/use-milestones'
import { useProjectMemberNames } from '@/hooks/use-team'
import { ProgressRing } from '@/components/ui/ProgressRing'
import { Button } from '@/components/ui/Button'
import { CardSkeleton } from '@/components/ui/Skeleton'
import { MilestoneAccordion } from './MilestoneAccordion'
import { AddMilestoneModal } from './AddMilestoneModal'
import { canCreateStructure, canReorderStructure } from '@/utils/permissions'
import type { UserRole } from '@/types/roles'

interface BlockDetailClientProps {
  blockId: string
  projectId: string
  projectName: string
  role: UserRole | null
}

export function BlockDetailClient({
  blockId,
  projectId,
  projectName,
  role,
}: BlockDetailClientProps) {
  const { data: block, isLoading, error } = useBlock(blockId)
  const [milestoneModalOpen, setMilestoneModalOpen] = useState(false)
  const reorderMilestones = useReorderMilestones()
  const nameFor = useProjectMemberNames(projectId)

  const canAdd = canCreateStructure(role)
  const canDrag = canReorderStructure(role)

  const realtimeQueryKeys = useMemo(
    () => [['blocks', blockId], ['projects', projectId], ['projects']],
    [blockId, projectId],
  )

  useRealtime({
    table: 'checklist_tasks',
    queryKeys: realtimeQueryKeys,
  })

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const milestones = useMemo(
    () => (block ? [...block.milestones].sort((a, b) => a.sort_order - b.sort_order) : []),
    [block],
  )

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (!over || active.id === over.id) return

      const oldIndex = milestones.findIndex((m) => m.id === active.id)
      const newIndex = milestones.findIndex((m) => m.id === over.id)
      if (oldIndex === -1 || newIndex === -1) return

      const reordered = arrayMove(milestones, oldIndex, newIndex)
      reorderMilestones.mutate({ orderedIds: reordered.map((m) => m.id) })
    },
    [milestones, reorderMilestones],
  )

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

  const nextMilestoneSortOrder =
    milestones.length > 0 ? Math.max(...milestones.map((m) => m.sort_order ?? 0)) + 1 : 0

  return (
    <div className="px-4 py-6 lg:px-8">
      <nav className="mb-4 flex items-center gap-1.5 text-label text-muted">
        <Link href="/projects" className="transition-colors hover:text-primary">
          Projects
        </Link>
        <span>/</span>
        <Link href={`/projects/${projectId}`} className="transition-colors hover:text-primary">
          {projectName}
        </Link>
        <span>/</span>
        <span className="text-on-surface">{block.name}</span>
      </nav>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate font-headline text-[1.75rem] font-semibold text-on-surface">
            {block.name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {milestones.length} milestones
            {canDrag && milestones.length > 1 && (
              <span className="ml-2 hidden items-center gap-1 text-xs text-muted sm:inline-flex">
                <GripVertical className="inline h-3 w-3" />
                drag to reorder
              </span>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="flex items-center gap-2">
            <ProgressRing value={block.progress_pct} size={52} strokeWidth={4.5} />
            <span className="hidden text-sm font-medium text-muted sm:block">Complete</span>
          </div>
          {canAdd && (
            <Button size="sm" onClick={() => setMilestoneModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Milestone
            </Button>
          )}
        </div>
      </div>

      {milestones.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl bg-surface-container py-12 text-center inner-glow">
          <p className="text-sm font-medium text-on-surface">No milestones yet</p>
          {canAdd && (
            <Button size="sm" className="mt-3" onClick={() => setMilestoneModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Milestone
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
              items={milestones.map((m) => m.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-3">
                {milestones.map((milestone) => (
                  <MilestoneAccordion
                    key={milestone.id}
                    milestone={milestone}
                    role={role}
                    blockName={block.name}
                    nameFor={nameFor}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {canAdd && (
            <button
              onClick={() => setMilestoneModalOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[rgba(56,58,55,0.5)] py-4 text-sm font-medium text-muted transition-colors hover:border-primary hover:text-primary"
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
