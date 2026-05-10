import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const projectId = request.nextUrl.searchParams.get('project_id')
  if (!projectId) {
    return NextResponse.json({ error: 'project_id is required' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const client = supabase as any

  // Fetch all data in parallel
  const [
    projectRes,
    blocksRes,
    logsRes,
    inventoryRes,
    purchaseRes,
    pendingLogsRes,
  ] = await Promise.all([
    // 1. Project info
    client
      .from('projects')
      .select('id, name, progress_pct, status, budget')
      .eq('id', projectId)
      .single(),

    // 2. Blocks with milestones and tasks
    client
      .from('blocks')
      .select('id, progress_pct, milestones(id, status, checklist_tasks(id, status, updated_at))')
      .eq('project_id', projectId),

    // 3. Daily logs with attendance (last 7 days)
    client
      .from('daily_logs')
      .select('id, log_date, attendance_records(worker_type, count)')
      .eq('project_id', projectId)
      .gte('log_date', sevenDaysAgo())
      .order('log_date', { ascending: true }),

    // 4. Inventory with materials
    client
      .from('project_inventory')
      .select('id, available_qty, material:materials(id, reorder_threshold)')
      .eq('project_id', projectId),

    // 5. Pending purchase requests
    client
      .from('purchase_requests')
      .select('id')
      .eq('project_id', projectId)
      .eq('status', 'pending'),

    // 6. Unverified/unapproved daily logs
    client
      .from('daily_logs')
      .select('id')
      .eq('project_id', projectId)
      .in('status', ['submitted', 'verified']),
  ])

  if (projectRes.error || !projectRes.data) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 })
  }

  const project = projectRes.data
  const blocks = (blocksRes.data ?? []) as any[]

  // Flatten milestones and tasks
  const allMilestones: any[] = []
  const allTasks: any[] = []
  for (const block of blocks) {
    for (const ms of block.milestones ?? []) {
      allMilestones.push(ms)
      for (const task of ms.checklist_tasks ?? []) {
        allTasks.push(task)
      }
    }
  }

  // Block summary
  const blocksSummary = {
    total: blocks.length,
    completed: blocks.filter((b: any) => Number(b.progress_pct) === 100).length,
    in_progress: blocks.filter(
      (b: any) => Number(b.progress_pct) > 0 && Number(b.progress_pct) < 100,
    ).length,
    pending: blocks.filter((b: any) => Number(b.progress_pct) === 0).length,
  }

  // Milestone summary
  const milestonesSummary = {
    total: allMilestones.length,
    completed: allMilestones.filter((m) => m.status === 'completed').length,
    ongoing: allMilestones.filter((m) => m.status === 'ongoing').length,
    pending: allMilestones.filter((m) => m.status === 'pending').length,
  }

  // Task summary
  const tasksSummary = {
    total: allTasks.length,
    completed: allTasks.filter((t) => t.status === 'completed').length,
    ongoing: allTasks.filter((t) => t.status === 'ongoing').length,
    pending: allTasks.filter((t) => t.status === 'pending').length,
  }

  // Daily productivity: tasks completed per day (last 7 days)
  // We look at updated_at on completed tasks to approximate completion date
  const dailyProductivity = buildDailyProductivity(allTasks)

  // Labour by worker type (last 7 days)
  const logs = (logsRes.data ?? []) as any[]
  const labourMap = new Map<string, number>()
  for (const log of logs) {
    for (const att of log.attendance_records ?? []) {
      labourMap.set(att.worker_type, (labourMap.get(att.worker_type) ?? 0) + att.count)
    }
  }
  const labour = Array.from(labourMap.entries())
    .map(([worker_type, total_count]) => ({ worker_type, total_count }))
    .sort((a, b) => b.total_count - a.total_count)

  // Stock status
  const inventoryItems = (inventoryRes.data ?? []) as any[]
  let sufficient = 0
  let low = 0
  let critical = 0
  for (const item of inventoryItems) {
    const available = Number(item.available_qty)
    const threshold = Number(item.material?.reorder_threshold ?? 0)
    if (!threshold) {
      sufficient++
    } else if (available < threshold) {
      critical++
    } else if (available < threshold * 2) {
      low++
    } else {
      sufficient++
    }
  }

  const response = {
    project: {
      name: project.name,
      progress_pct: project.progress_pct,
      status: project.status,
      budget: project.budget,
    },
    blocks: blocksSummary,
    milestones: milestonesSummary,
    tasks: tasksSummary,
    daily_productivity: dailyProductivity,
    labour,
    stock_status: { sufficient, low, critical },
    pending_approvals: {
      purchase_requests: purchaseRes.data?.length ?? 0,
      daily_logs: pendingLogsRes.data?.length ?? 0,
    },
  }

  return NextResponse.json(response)
}

function sevenDaysAgo(): string {
  const d = new Date()
  d.setDate(d.getDate() - 7)
  return d.toISOString().split('T')[0]
}

function buildDailyProductivity(tasks: any[]): { date: string; completed: number }[] {
  const today = new Date()
  const result: { date: string; completed: number }[] = []

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const dateStr = d.toISOString().split('T')[0]

    const count = tasks.filter((t) => {
      if (t.status !== 'completed' || !t.updated_at) return false
      const taskDate = t.updated_at.split('T')[0]
      return taskDate === dateStr
    }).length

    result.push({ date: dateStr, completed: count })
  }

  return result
}
