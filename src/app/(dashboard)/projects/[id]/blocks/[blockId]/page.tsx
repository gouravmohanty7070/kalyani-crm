import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Topbar } from '@/components/layout/Topbar'
import { StatusBadge } from '@/components/ui/Badge'
import { ProgressRing, ProgressBar } from '@/components/ui/ProgressRing'
import { Card } from '@/components/ui/Card'
import { CheckSquare, Square, ChevronDown } from 'lucide-react'
import type { Tables, Enums } from '@/types/database'

interface TaskRow {
  id: string
  title: string
  sort_order: number
  status: Enums<'task_status'>
}

interface MilestoneRow extends Tables<'milestones'> {
  checklist_tasks: TaskRow[]
}

interface BlockWithMilestones extends Tables<'blocks'> {
  milestones: MilestoneRow[]
}

interface BlockDetailPageProps {
  params: Promise<{ id: string; blockId: string }>
}

export default async function BlockDetailPage({ params }: BlockDetailPageProps) {
  const { id, blockId } = await params
  const supabase = await createClient()

  const client = supabase as any
  const { data, error } = await client
    .from('blocks')
    .select(
      `id, name, sort_order, progress_pct, project_id, created_at, updated_at,
       milestones (
         id, name, sort_order, status, progress_pct, planned_start, planned_end,
         actual_start, actual_end, block_id, created_at, updated_at,
         checklist_tasks (id, title, sort_order, status)
       )`,
    )
    .eq('id', blockId)
    .single()

  if (error || !data) notFound()

  const block = data as BlockWithMilestones

  const milestones = [...block.milestones].sort((a, b) => a.sort_order - b.sort_order)

  return (
    <>
      <Topbar title={block.name} />

      <div className="px-4 py-6 lg:px-6">
        {/* Breadcrumb + header */}
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-stone-500">
              <a href={`/projects/${id}`} className="hover:text-brand-500">
                Project
              </a>{' '}
              / {block.name}
            </p>
            <h1 className="mt-1 text-xl font-bold text-stone-900">{block.name}</h1>
          </div>
          <ProgressRing value={block.progress_pct} size={56} strokeWidth={5} />
        </div>

        {/* Milestones */}
        <div className="space-y-3">
          {milestones.map((milestone) => {
            const tasks = [...milestone.checklist_tasks].sort(
              (a, b) => a.sort_order - b.sort_order,
            )
            const completedTasks = tasks.filter((t) => t.status === 'completed').length

            return (
              <Card key={milestone.id} padding="none" className="overflow-hidden">
                {/* Milestone header */}
                <div className="flex items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-stone-900">{milestone.name}</h3>
                      <StatusBadge status={milestone.status} dot />
                    </div>
                    <p className="mt-1 text-xs text-stone-500">
                      {completedTasks}/{tasks.length} tasks
                    </p>
                    <ProgressBar
                      value={milestone.progress_pct}
                      showLabel
                      size="sm"
                      className="mt-2"
                    />
                  </div>
                  <ChevronDown className="h-4 w-4 shrink-0 text-stone-400" />
                </div>

                {/* Tasks */}
                {tasks.length > 0 && (
                  <div className="border-t border-stone-100">
                    {tasks.map((task, idx) => (
                      <div
                        key={task.id}
                        className={`flex items-center gap-3 px-4 py-2.5 text-sm ${
                          idx !== tasks.length - 1 ? 'border-b border-stone-50' : ''
                        }`}
                      >
                        {task.status === 'completed' ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-green-500" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-stone-300" />
                        )}
                        <span
                          className={`flex-1 ${
                            task.status === 'completed'
                              ? 'text-stone-400 line-through'
                              : 'text-stone-700'
                          }`}
                        >
                          {task.title}
                        </span>
                        {task.status === 'ongoing' && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-medium text-blue-600">
                            In Progress
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      </div>
    </>
  )
}
