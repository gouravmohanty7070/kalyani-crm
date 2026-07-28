/**
 * Aggregation for the Analytics page.
 *
 * Deliberately pure and free of React so the QA script can run the exact same
 * maths against production rows and compare totals.
 */

export interface AnalyticsProject {
  id: string
  name: string
  status: string
  budget: number | null
  progress_pct: number
  start_date: string | null
  expected_end_date: string | null
}

export interface AnalyticsBlock {
  id: string
  name: string
  project_id: string
  progress_pct: number
}

export interface AnalyticsMilestone {
  id: string
  name: string
  block_id: string
  status: string
  progress_pct: number
  planned_start: string | null
  planned_end: string | null
  actual_end: string | null
}

export interface AnalyticsTask {
  id: string
  status: string
  completed_at: string | null
  marked_at: string | null
  verified_at: string | null
  marked_by: string | null
  verified_by: string | null
  block_id: string
  project_id: string
}

export interface AnalyticsInventory {
  id: string
  project_id: string
  available_qty: number
  used_qty: number
  material_name: string
  unit: string
  reorder_threshold: number | null
}

export interface AnalyticsTransaction {
  id: string
  project_id: string
  type: string
  quantity: number
  created_at: string
  material_name: string
  unit: string
  block_name: string | null
  milestone_name: string | null
}

export interface AnalyticsPurchaseRequest {
  id: string
  project_id: string
  status: string
  urgency: string
  quantity: number
  created_at: string
  material_name: string
  unit: string
}

export interface AnalyticsDailyLog {
  id: string
  project_id: string
  log_date: string
  status: string
  submitted_by: string | null
}

export interface AnalyticsAttendance {
  worker_type: string
  count: number
  log_date: string
  project_id: string
}

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------

function round(n: number, dp = 1): number {
  const f = 10 ** dp
  return Math.round(n * f) / f
}

function daysBetween(from: string, to: string): number {
  const ms = new Date(to).getTime() - new Date(from).getTime()
  return Math.round(ms / 86_400_000)
}

/** Monday-based week key, so weekly buckets line up with site reporting. */
export function weekStart(dateIso: string): string {
  const d = new Date(dateIso)
  const day = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - day)
  return d.toISOString().slice(0, 10)
}

// ---------------------------------------------------------------
// Headline numbers
// ---------------------------------------------------------------

export interface Kpis {
  projectCount: number
  activeProjects: number
  avgProgress: number
  totalBudget: number
  tasksCompleted: number
  tasksTotal: number
  tasksAwaitingVerification: number
  lowStockCount: number
  pendingRequests: number
  workersLast7Days: number
  logsLast7Days: number
  overdueProjects: number
}

export function computeKpis(input: {
  projects: AnalyticsProject[]
  tasks: AnalyticsTask[]
  inventory: AnalyticsInventory[]
  requests: AnalyticsPurchaseRequest[]
  attendance: AnalyticsAttendance[]
  logs: AnalyticsDailyLog[]
  today: string
}): Kpis {
  const { projects, tasks, inventory, requests, attendance, logs, today } = input
  const weekAgo = new Date(new Date(today).getTime() - 6 * 86_400_000).toISOString().slice(0, 10)

  return {
    projectCount: projects.length,
    activeProjects: projects.filter((p) => p.status === 'active').length,
    avgProgress: projects.length
      ? round(projects.reduce((s, p) => s + Number(p.progress_pct ?? 0), 0) / projects.length)
      : 0,
    totalBudget: projects.reduce((s, p) => s + Number(p.budget ?? 0), 0),
    tasksCompleted: tasks.filter((t) => t.status === 'completed').length,
    tasksTotal: tasks.length,
    tasksAwaitingVerification: tasks.filter((t) => t.status === 'ongoing').length,
    lowStockCount: lowStock(inventory).length,
    pendingRequests: requests.filter((r) => r.status === 'pending').length,
    workersLast7Days: attendance
      .filter((a) => a.log_date >= weekAgo && a.log_date <= today)
      .reduce((s, a) => s + Number(a.count ?? 0), 0),
    logsLast7Days: logs.filter((l) => l.log_date >= weekAgo && l.log_date <= today).length,
    overdueProjects: projects.filter(
      (p) =>
        p.expected_end_date &&
        p.expected_end_date < today &&
        p.status !== 'completed' &&
        Number(p.progress_pct ?? 0) < 100,
    ).length,
  }
}

// ---------------------------------------------------------------
// Materials
// ---------------------------------------------------------------

export interface LowStockRow extends AnalyticsInventory {
  shortfall: number
  severity: 'out' | 'critical' | 'low'
}

/** Materials at or below their reorder threshold, worst first. */
export function lowStock(inventory: AnalyticsInventory[]): LowStockRow[] {
  return inventory
    .filter(
      (i) => i.reorder_threshold != null && Number(i.available_qty) <= Number(i.reorder_threshold),
    )
    .map((i) => {
      const threshold = Number(i.reorder_threshold)
      const available = Number(i.available_qty)
      return {
        ...i,
        shortfall: round(Math.max(threshold - available, 0), 2),
        severity: available <= 0 ? 'out' : available <= threshold / 2 ? 'critical' : 'low',
      } as LowStockRow
    })
    .sort((a, b) => Number(a.available_qty) - Number(b.available_qty))
}

export interface MaterialFlowRow {
  material: string
  unit: string
  received: number
  issued: number
  net: number
}

export function materialFlow(transactions: AnalyticsTransaction[]): MaterialFlowRow[] {
  const map = new Map<string, MaterialFlowRow>()

  for (const t of transactions) {
    const row = map.get(t.material_name) ?? {
      material: t.material_name,
      unit: t.unit,
      received: 0,
      issued: 0,
      net: 0,
    }
    const qty = Number(t.quantity ?? 0)
    if (t.type === 'received') row.received += qty
    else row.issued += qty
    row.net = round(row.received - row.issued, 2)
    map.set(t.material_name, row)
  }

  return [...map.values()]
    .map((r) => ({ ...r, received: round(r.received, 2), issued: round(r.issued, 2) }))
    .sort((a, b) => b.issued + b.received - (a.issued + a.received))
}

export interface ConsumptionRow {
  label: string
  issued: number
  transactions: number
}

/** Where issued material actually went. Untagged issues are grouped, not hidden. */
export function consumptionByBlock(transactions: AnalyticsTransaction[]): ConsumptionRow[] {
  const map = new Map<string, ConsumptionRow>()

  for (const t of transactions.filter((x) => x.type === 'issued')) {
    const label = t.block_name ?? 'Not tagged to a block'
    const row = map.get(label) ?? { label, issued: 0, transactions: 0 }
    row.issued = round(row.issued + Number(t.quantity ?? 0), 2)
    row.transactions += 1
    map.set(label, row)
  }

  return [...map.values()].sort((a, b) => b.issued - a.issued)
}

export interface RequestAgeRow extends AnalyticsPurchaseRequest {
  ageDays: number
}

export function requestAging(requests: AnalyticsPurchaseRequest[], today: string): RequestAgeRow[] {
  const urgencyRank: Record<string, number> = { high: 0, medium: 1, low: 2 }
  return requests
    .filter((r) => r.status === 'pending')
    .map((r) => ({ ...r, ageDays: Math.max(daysBetween(r.created_at.slice(0, 10), today), 0) }))
    .sort(
      (a, b) =>
        (urgencyRank[a.urgency] ?? 3) - (urgencyRank[b.urgency] ?? 3) || b.ageDays - a.ageDays,
    )
}

// ---------------------------------------------------------------
// Progress and schedule
// ---------------------------------------------------------------

export function taskStatusCounts(tasks: AnalyticsTask[]): { name: string; value: number }[] {
  const completed = tasks.filter((t) => t.status === 'completed').length
  const ongoing = tasks.filter((t) => t.status === 'ongoing').length
  const pending = tasks.length - completed - ongoing
  return [
    { name: 'Completed', value: completed },
    { name: 'Awaiting verification', value: ongoing },
    { name: 'Not started', value: pending },
  ]
}

export interface BlockProgressRow {
  label: string
  progress: number
  completed: number
  total: number
}

export function progressByBlock(
  blocks: AnalyticsBlock[],
  tasks: AnalyticsTask[],
  projectNameById: Map<string, string>,
  showProjectName: boolean,
): BlockProgressRow[] {
  return blocks
    .map((b) => {
      const blockTasks = tasks.filter((t) => t.block_id === b.id)
      const completed = blockTasks.filter((t) => t.status === 'completed').length
      return {
        label: showProjectName ? `${projectNameById.get(b.project_id) ?? '—'} · ${b.name}` : b.name,
        progress: round(Number(b.progress_pct ?? 0)),
        completed,
        total: blockTasks.length,
      }
    })
    .sort((a, b) => b.progress - a.progress)
}

export interface ScheduleHealthRow {
  id: string
  name: string
  status: string
  progress: number
  elapsedPct: number | null
  daysRemaining: number | null
  /** Progress minus schedule elapsed. Negative means behind. */
  variance: number | null
  verdict: 'no_dates' | 'overdue' | 'behind' | 'on_track' | 'ahead' | 'done'
}

/**
 * Compares how much of the programme has elapsed with how much work is done.
 * A project 80% through its timeline at 20% progress is the signal here.
 */
export function scheduleHealth(projects: AnalyticsProject[], today: string): ScheduleHealthRow[] {
  return projects
    .map((p) => {
      const progress = round(Number(p.progress_pct ?? 0))

      if (!p.start_date || !p.expected_end_date) {
        return {
          id: p.id,
          name: p.name,
          status: p.status,
          progress,
          elapsedPct: null,
          daysRemaining: null,
          variance: null,
          verdict: 'no_dates' as const,
        }
      }

      const total = Math.max(daysBetween(p.start_date, p.expected_end_date), 1)
      const gone = daysBetween(p.start_date, today)
      const elapsedPct = round(Math.min(Math.max((gone / total) * 100, 0), 100))
      const daysRemaining = daysBetween(today, p.expected_end_date)
      const variance = round(progress - elapsedPct)

      let verdict: ScheduleHealthRow['verdict']
      if (progress >= 100) verdict = 'done'
      else if (p.expected_end_date < today) verdict = 'overdue'
      else if (variance <= -15) verdict = 'behind'
      else if (variance >= 10) verdict = 'ahead'
      else verdict = 'on_track'

      return {
        id: p.id,
        name: p.name,
        status: p.status,
        progress,
        elapsedPct,
        daysRemaining,
        variance,
        verdict,
      }
    })
    .sort((a, b) => (a.variance ?? 999) - (b.variance ?? 999))
}

export interface MilestoneRiskRow {
  id: string
  name: string
  blockName: string
  status: string
  progress: number
  plannedEnd: string
  daysLate: number
}

/** Milestones past their target date, plus those due within a week. */
export function milestoneRisk(
  milestones: AnalyticsMilestone[],
  blockNameById: Map<string, string>,
  today: string,
): { overdue: MilestoneRiskRow[]; dueSoon: MilestoneRiskRow[]; withTargets: number } {
  const withTargets = milestones.filter((m) => m.planned_end).length
  const open = milestones.filter((m) => m.planned_end && m.status !== 'completed')

  const rows = open.map((m) => ({
    id: m.id,
    name: m.name,
    blockName: blockNameById.get(m.block_id) ?? '—',
    status: m.status,
    progress: round(Number(m.progress_pct ?? 0)),
    plannedEnd: m.planned_end as string,
    daysLate: daysBetween(m.planned_end as string, today),
  }))

  return {
    withTargets,
    overdue: rows.filter((r) => r.daysLate > 0).sort((a, b) => b.daysLate - a.daysLate),
    dueSoon: rows
      .filter((r) => r.daysLate <= 0 && r.daysLate >= -7)
      .sort((a, b) => b.daysLate - a.daysLate),
  }
}

export interface TrendPoint {
  week: string
  completed: number
}

/** Verified task counts per week, oldest first. */
export function completionTrend(tasks: AnalyticsTask[], weeks = 8, today?: string): TrendPoint[] {
  const end = weekStart(today ?? new Date().toISOString())
  const buckets = new Map<string, number>()

  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(end)
    d.setUTCDate(d.getUTCDate() - i * 7)
    buckets.set(d.toISOString().slice(0, 10), 0)
  }

  for (const t of tasks) {
    const stamp = t.completed_at ?? t.verified_at
    if (!stamp) continue
    const key = weekStart(stamp)
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1)
  }

  return [...buckets.entries()].map(([week, completed]) => ({ week, completed }))
}

// ---------------------------------------------------------------
// Manpower
// ---------------------------------------------------------------

export interface TradeRow {
  trade: string
  workers: number
  share: number
}

export function manpowerByTrade(attendance: AnalyticsAttendance[]): TradeRow[] {
  const total = attendance.reduce((s, a) => s + Number(a.count ?? 0), 0)
  const map = new Map<string, number>()

  for (const a of attendance) {
    map.set(a.worker_type, (map.get(a.worker_type) ?? 0) + Number(a.count ?? 0))
  }

  return [...map.entries()]
    .map(([trade, workers]) => ({
      trade: trade.replace(/_/g, ' '),
      workers,
      share: total ? round((workers / total) * 100) : 0,
    }))
    .sort((a, b) => b.workers - a.workers)
}

export interface ManpowerPoint {
  date: string
  workers: number
}

export function manpowerTrend(attendance: AnalyticsAttendance[]): ManpowerPoint[] {
  const map = new Map<string, number>()
  for (const a of attendance) {
    map.set(a.log_date, (map.get(a.log_date) ?? 0) + Number(a.count ?? 0))
  }
  return [...map.entries()]
    .map(([date, workers]) => ({ date, workers }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

// ---------------------------------------------------------------
// Team and workflow
// ---------------------------------------------------------------

export interface ComplianceRow {
  projectId: string
  projectName: string
  lastLogDate: string | null
  daysSinceLastLog: number | null
  logsLast30Days: number
  drafts: number
}

export function logCompliance(
  projects: AnalyticsProject[],
  logs: AnalyticsDailyLog[],
  today: string,
): ComplianceRow[] {
  const monthAgo = new Date(new Date(today).getTime() - 29 * 86_400_000).toISOString().slice(0, 10)

  return projects
    .map((p) => {
      const mine = logs.filter((l) => l.project_id === p.id)
      const submitted = mine.filter((l) => l.status !== 'draft')
      const lastLogDate =
        submitted.length > 0
          ? submitted
              .map((l) => l.log_date)
              .sort()
              .slice(-1)[0]
          : null

      return {
        projectId: p.id,
        projectName: p.name,
        lastLogDate,
        daysSinceLastLog: lastLogDate ? daysBetween(lastLogDate, today) : null,
        logsLast30Days: submitted.filter((l) => l.log_date >= monthAgo).length,
        drafts: mine.filter((l) => l.status === 'draft').length,
      }
    })
    .sort((a, b) => (b.daysSinceLastLog ?? 9999) - (a.daysSinceLastLog ?? 9999))
}

export interface ThroughputRow {
  userId: string
  name: string
  marked: number
  verified: number
}

/** Who is reporting work and who is signing it off. */
export function verificationThroughput(
  tasks: AnalyticsTask[],
  nameById: Map<string, string>,
): ThroughputRow[] {
  const map = new Map<string, ThroughputRow>()

  const bump = (userId: string | null, key: 'marked' | 'verified') => {
    if (!userId) return
    const row = map.get(userId) ?? {
      userId,
      name: nameById.get(userId) ?? 'Unknown user',
      marked: 0,
      verified: 0,
    }
    row[key] += 1
    map.set(userId, row)
  }

  for (const t of tasks) {
    bump(t.marked_by, 'marked')
    if (t.status === 'completed') bump(t.verified_by, 'verified')
  }

  return [...map.values()].sort((a, b) => b.marked + b.verified - (a.marked + a.verified))
}
