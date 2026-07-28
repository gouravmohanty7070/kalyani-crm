/**
 * QA for the Analytics page.
 *
 * Two halves:
 *  1. Runs the real aggregation functions from src/lib/analytics.ts over live
 *     production rows and asserts the totals reconcile with the raw data.
 *  2. Signs in as a throwaway supervisor and an owner to prove the analytics
 *     queries are scoped by membership + RLS, so site staff cannot read figures
 *     from projects they are not on.
 *
 *   npx tsx scripts/qa-analytics.ts
 */
import { config } from 'dotenv'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  completionTrend,
  computeKpis,
  consumptionByBlock,
  logCompliance,
  lowStock,
  manpowerByTrade,
  manpowerTrend,
  materialFlow,
  milestoneRisk,
  progressByBlock,
  requestAging,
  scheduleHealth,
  taskStatusCounts,
  verificationThroughput,
  weekStart,
  type AnalyticsAttendance,
  type AnalyticsBlock,
  type AnalyticsDailyLog,
  type AnalyticsInventory,
  type AnalyticsMilestone,
  type AnalyticsProject,
  type AnalyticsPurchaseRequest,
  type AnalyticsTask,
  type AnalyticsTransaction,
} from '../src/lib/analytics'

config({ path: '.env.local' })

if (typeof globalThis.WebSocket === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(globalThis as any).WebSocket = class {}
}

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } })

const STAMP = Date.now()
const PASSWORD = `QaPass!${STAMP}`
const TODAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date())

let passed = 0
let failed = 0

function check(name: string, ok: boolean, detail = '') {
  if (ok) {
    passed++
    console.log(`  PASS  ${name}${detail ? ` — ${detail}` : ''}`)
  } else {
    failed++
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

type Embedded<T> = T | T[] | null
function one<T>(value: Embedded<T>): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null)
}

/** Mirrors useAnalyticsData so the QA exercises the same queries and shaping. */
async function loadScope(client: SupabaseClient, ids: string[]) {
  const [projects, blocks, tasks, inventory, transactions, requests, logs, attendance, members] =
    await Promise.all([
      client
        .from('projects')
        .select('id, name, status, budget, progress_pct, start_date, expected_end_date')
        .in('id', ids),
      client
        .from('blocks')
        .select(
          `id, name, project_id, progress_pct,
           milestones(id, name, block_id, status, progress_pct, planned_start, planned_end, actual_end)`,
        )
        .in('project_id', ids),
      client
        .from('checklist_tasks')
        .select(
          `id, status, completed_at, marked_at, verified_at, marked_by, verified_by,
           milestones!inner(id, block_id, blocks!inner(id, project_id))`,
        )
        .in('milestones.blocks.project_id', ids),
      client
        .from('project_inventory')
        .select(
          'id, project_id, available_qty, used_qty, materials!inner(name, unit, reorder_threshold)',
        )
        .in('project_id', ids),
      client
        .from('material_transactions')
        .select(
          `id, type, quantity, created_at, blocks(name), milestones(name),
           project_inventory!inner(project_id, materials!inner(name, unit))`,
        )
        .in('project_inventory.project_id', ids),
      client
        .from('purchase_requests')
        .select(
          'id, project_id, status, urgency, quantity, created_at, materials!inner(name, unit)',
        )
        .in('project_id', ids),
      client
        .from('daily_logs')
        .select('id, project_id, log_date, status, submitted_by')
        .in('project_id', ids),
      client
        .from('attendance_records')
        .select('worker_type, count, daily_logs!inner(project_id, log_date)')
        .in('daily_logs.project_id', ids),
      client
        .from('project_members')
        .select('user_id, profiles(id, full_name)')
        .in('project_id', ids),
    ])

  const err =
    projects.error ??
    blocks.error ??
    tasks.error ??
    inventory.error ??
    transactions.error ??
    requests.error ??
    logs.error ??
    attendance.error ??
    members.error
  if (err) throw new Error(`loadScope: ${err.message}`)

  const blockRows: AnalyticsBlock[] = []
  const milestoneRows: AnalyticsMilestone[] = []
  for (const raw of blocks.data ?? []) {
    const b = raw as unknown as AnalyticsBlock & { milestones: AnalyticsMilestone[] }
    blockRows.push({
      id: b.id,
      name: b.name,
      project_id: b.project_id,
      progress_pct: Number(b.progress_pct ?? 0),
    })
    for (const m of b.milestones ?? []) milestoneRows.push(m)
  }

  const taskRows: AnalyticsTask[] = (tasks.data ?? []).map((raw) => {
    const t = raw as unknown as AnalyticsTask & {
      milestones: Embedded<{ block_id: string; blocks: Embedded<{ project_id: string }> }>
    }
    const ms = one(t.milestones)
    const bl = ms ? one(ms.blocks) : null
    return {
      id: t.id,
      status: t.status,
      completed_at: t.completed_at,
      marked_at: t.marked_at,
      verified_at: t.verified_at,
      marked_by: t.marked_by,
      verified_by: t.verified_by,
      block_id: ms?.block_id ?? '',
      project_id: bl?.project_id ?? '',
    }
  })

  const inventoryRows: AnalyticsInventory[] = (inventory.data ?? []).map((raw) => {
    const i = raw as unknown as AnalyticsInventory & {
      materials: Embedded<{ name: string; unit: string; reorder_threshold: number | null }>
    }
    const m = one(i.materials)
    return {
      id: i.id,
      project_id: i.project_id,
      available_qty: Number(i.available_qty ?? 0),
      used_qty: Number(i.used_qty ?? 0),
      material_name: m?.name ?? '',
      unit: m?.unit ?? '',
      reorder_threshold: m?.reorder_threshold == null ? null : Number(m.reorder_threshold),
    }
  })

  const transactionRows: AnalyticsTransaction[] = (transactions.data ?? []).map((raw) => {
    const t = raw as unknown as {
      id: string
      type: string
      quantity: number
      created_at: string
      blocks: Embedded<{ name: string }>
      milestones: Embedded<{ name: string }>
      project_inventory: Embedded<{
        project_id: string
        materials: Embedded<{ name: string; unit: string }>
      }>
    }
    const inv = one(t.project_inventory)
    const mat = inv ? one(inv.materials) : null
    return {
      id: t.id,
      project_id: inv?.project_id ?? '',
      type: t.type,
      quantity: Number(t.quantity ?? 0),
      created_at: t.created_at,
      material_name: mat?.name ?? '',
      unit: mat?.unit ?? '',
      block_name: one(t.blocks)?.name ?? null,
      milestone_name: one(t.milestones)?.name ?? null,
    }
  })

  const requestRows: AnalyticsPurchaseRequest[] = (requests.data ?? []).map((raw) => {
    const r = raw as unknown as AnalyticsPurchaseRequest & {
      materials: Embedded<{ name: string; unit: string }>
    }
    const m = one(r.materials)
    return {
      id: r.id,
      project_id: r.project_id,
      status: r.status,
      urgency: r.urgency,
      quantity: Number(r.quantity ?? 0),
      created_at: r.created_at,
      material_name: m?.name ?? '',
      unit: m?.unit ?? '',
    }
  })

  const attendanceRows: AnalyticsAttendance[] = (attendance.data ?? []).map((raw) => {
    const a = raw as unknown as {
      worker_type: string
      count: number
      daily_logs: Embedded<{ project_id: string; log_date: string }>
    }
    const log = one(a.daily_logs)
    return {
      worker_type: a.worker_type,
      count: Number(a.count ?? 0),
      log_date: log?.log_date ?? '',
      project_id: log?.project_id ?? '',
    }
  })

  const names = new Map<string, string>()
  for (const raw of members.data ?? []) {
    const p = one(
      (raw as unknown as { profiles: Embedded<{ id: string; full_name: string | null }> }).profiles,
    )
    if (p?.id) names.set(p.id, p.full_name ?? 'Unknown')
  }

  return {
    projects: (projects.data ?? []) as AnalyticsProject[],
    blocks: blockRows,
    milestones: milestoneRows,
    tasks: taskRows,
    inventory: inventoryRows,
    transactions: transactionRows,
    requests: requestRows,
    logs: (logs.data ?? []) as AnalyticsDailyLog[],
    attendance: attendanceRows,
    names,
  }
}

async function aggregationTests() {
  console.log('\n--- Aggregation against live data ---')

  const { data: allProjects } = await admin.from('projects').select('id, name')
  const ids = (allProjects ?? []).map((p) => p.id)
  const d = await loadScope(admin, ids)

  console.log(
    `  scope: ${d.projects.length} projects, ${d.blocks.length} blocks, ${d.milestones.length} milestones, ` +
      `${d.tasks.length} tasks, ${d.transactions.length} transactions, ${d.logs.length} logs`,
  )

  // Task status split must account for every task exactly once.
  const statuses = taskStatusCounts(d.tasks)
  const statusSum = statuses.reduce((s, x) => s + x.value, 0)
  check(
    'task status split covers every task',
    statusSum === d.tasks.length,
    `${statusSum} vs ${d.tasks.length}`,
  )

  const rawCompleted = d.tasks.filter((t) => t.status === 'completed').length
  check(
    'completed count matches raw rows',
    statuses.find((s) => s.name === 'Completed')?.value === rawCompleted,
    `${rawCompleted} completed`,
  )

  // Every task must resolve to a project and block, or the per-block charts lie.
  check(
    'every task resolved a project id',
    d.tasks.every((t) => !!t.project_id),
    `${d.tasks.filter((t) => !t.project_id).length} unresolved`,
  )
  check(
    'every task resolved a block id',
    d.tasks.every((t) => !!t.block_id),
    `${d.tasks.filter((t) => !t.block_id).length} unresolved`,
  )

  // Migration 00026: completion timestamps now exist for charting.
  const completedTasks = d.tasks.filter((t) => t.status === 'completed')
  const stamped = completedTasks.filter((t) => t.completed_at).length
  check(
    'every completed task has completed_at (migration 00026)',
    stamped === completedTasks.length,
    `${stamped}/${completedTasks.length}`,
  )

  const trend = completionTrend(d.tasks, 8, TODAY)
  check('completion trend returns 8 weekly buckets', trend.length === 8)
  check(
    'trend buckets are Monday-aligned and ascending',
    trend.every((p, i) => p.week === weekStart(p.week) && (i === 0 || p.week > trend[i - 1].week)),
  )
  const trendTotal = trend.reduce((s, p) => s + p.completed, 0)
  const inWindow = completedTasks.filter((t) => {
    const stamp = t.completed_at ?? t.verified_at
    return stamp && weekStart(stamp) >= trend[0].week && weekStart(stamp) <= trend[7].week
  }).length
  check(
    'trend total matches tasks completed in the window',
    trendTotal === inWindow,
    `${trendTotal} vs ${inWindow}`,
  )

  // Material flow must reconcile with raw quantities.
  const flow = materialFlow(d.transactions)
  const flowReceived = flow.reduce((s, r) => s + r.received, 0)
  const flowIssued = flow.reduce((s, r) => s + r.issued, 0)
  const rawReceived = d.transactions
    .filter((t) => t.type === 'received')
    .reduce((s, t) => s + t.quantity, 0)
  const rawIssued = d.transactions
    .filter((t) => t.type === 'issued')
    .reduce((s, t) => s + t.quantity, 0)
  check(
    'material flow received total reconciles',
    Math.abs(flowReceived - rawReceived) < 0.01,
    `${flowReceived} vs ${rawReceived}`,
  )
  check(
    'material flow issued total reconciles',
    Math.abs(flowIssued - rawIssued) < 0.01,
    `${flowIssued} vs ${rawIssued}`,
  )

  const consumption = consumptionByBlock(d.transactions)
  const consumedTotal = consumption.reduce((s, r) => s + r.issued, 0)
  check(
    'consumption by block reconciles with issued total',
    Math.abs(consumedTotal - rawIssued) < 0.01,
    `${consumedTotal} vs ${rawIssued}`,
  )
  check(
    'no material transaction is silently dropped',
    consumption.reduce((s, r) => s + r.transactions, 0) ===
      d.transactions.filter((t) => t.type === 'issued').length,
  )

  // Low stock must agree with a direct comparison.
  const low = lowStock(d.inventory)
  const expectedLow = d.inventory.filter(
    (i) => i.reorder_threshold != null && i.available_qty <= i.reorder_threshold,
  ).length
  check(
    'low stock count matches direct comparison',
    low.length === expectedLow,
    `${low.length} low of ${d.inventory.length}`,
  )
  check(
    'low stock is sorted worst first',
    low.every((r, i) => i === 0 || r.available_qty >= low[i - 1].available_qty),
  )
  check(
    'severity classification is consistent',
    low.every((r) =>
      r.available_qty <= 0
        ? r.severity === 'out'
        : r.available_qty <= Number(r.reorder_threshold) / 2
          ? r.severity === 'critical'
          : r.severity === 'low',
    ),
  )

  const aging = requestAging(d.requests, TODAY)
  const pendingRaw = d.requests.filter((r) => r.status === 'pending').length
  check(
    'request aging covers every pending request',
    aging.length === pendingRaw,
    `${aging.length} pending`,
  )
  check(
    'request ages are never negative',
    aging.every((r) => r.ageDays >= 0),
  )
  check(
    'high urgency requests sort first',
    aging.every((r, i) => i === 0 || r.urgency !== 'high' || aging[i - 1].urgency === 'high'),
  )

  // Schedule health.
  const health = scheduleHealth(d.projects, TODAY)
  check('schedule health covers every project', health.length === d.projects.length)
  check(
    'projects without dates are flagged rather than guessed',
    health
      .filter((h) => !d.projects.find((p) => p.id === h.id)?.start_date)
      .every((h) => h.verdict === 'no_dates' && h.variance === null),
  )
  const overdueExpected = d.projects.filter(
    (p) =>
      p.expected_end_date &&
      p.expected_end_date < TODAY &&
      Number(p.progress_pct) < 100 &&
      p.status !== 'completed',
  )
  const overdueFlagged = health.filter((h) => h.verdict === 'overdue')
  check(
    'past-end-date projects are flagged overdue',
    overdueExpected.every((p) => overdueFlagged.some((h) => h.id === p.id)),
    overdueFlagged.map((h) => h.name).join(', ') || 'none',
  )
  check(
    'elapsed percentage stays within 0-100',
    health.every((h) => h.elapsedPct === null || (h.elapsedPct >= 0 && h.elapsedPct <= 100)),
  )

  const blockNames = new Map(d.blocks.map((b) => [b.id, b.name]))
  const risk = milestoneRisk(d.milestones, blockNames, TODAY)
  check(
    'milestone risk reports how many milestones have targets',
    risk.withTargets === d.milestones.filter((m) => m.planned_end).length,
    `${risk.withTargets}/${d.milestones.length} have a target date`,
  )
  check(
    'overdue milestones are all genuinely past target',
    risk.overdue.every((r) => r.plannedEnd < TODAY),
  )

  const byBlock = progressByBlock(
    d.blocks,
    d.tasks,
    new Map(d.projects.map((p) => [p.id, p.name])),
    true,
  )
  check('progress by block covers every block', byBlock.length === d.blocks.length)
  check(
    'per-block task totals sum to the task count',
    byBlock.reduce((s, b) => s + b.total, 0) === d.tasks.length,
    `${byBlock.reduce((s, b) => s + b.total, 0)} vs ${d.tasks.length}`,
  )

  // Manpower.
  const trades = manpowerByTrade(d.attendance)
  const tradeTotal = trades.reduce((s, t) => s + t.workers, 0)
  const rawWorkers = d.attendance.reduce((s, a) => s + a.count, 0)
  check(
    'trade mix reconciles with total workers',
    tradeTotal === rawWorkers,
    `${tradeTotal} vs ${rawWorkers}`,
  )
  const shareSum = trades.reduce((s, t) => s + t.share, 0)
  check(
    'trade shares add up to ~100%',
    trades.length === 0 || Math.abs(shareSum - 100) <= 1,
    `${shareSum}%`,
  )
  const mTrend = manpowerTrend(d.attendance)
  check(
    'manpower trend reconciles with total workers',
    mTrend.reduce((s, p) => s + p.workers, 0) === rawWorkers,
  )
  check(
    'manpower trend is date-ascending',
    mTrend.every((p, i) => i === 0 || p.date >= mTrend[i - 1].date),
  )

  // Log compliance.
  const compliance = logCompliance(d.projects, d.logs, TODAY)
  check('compliance covers every project', compliance.length === d.projects.length)
  check(
    'draft counts reconcile',
    compliance.reduce((s, c) => s + c.drafts, 0) ===
      d.logs.filter((l) => l.status === 'draft').length,
  )
  check(
    'last log date ignores drafts',
    compliance.every((c) => {
      if (!c.lastLogDate) return true
      const log = d.logs.find((l) => l.project_id === c.projectId && l.log_date === c.lastLogDate)
      return log?.status !== 'draft'
    }),
  )

  const throughput = verificationThroughput(d.tasks, d.names)
  check(
    'verified counts only come from completed tasks',
    throughput.reduce((s, t) => s + t.verified, 0) <= rawCompleted,
  )
  check(
    'marked counts reconcile with tasks carrying marked_by',
    throughput.reduce((s, t) => s + t.marked, 0) === d.tasks.filter((t) => t.marked_by).length,
  )

  // KPIs.
  const kpis = computeKpis({
    projects: d.projects,
    tasks: d.tasks,
    inventory: d.inventory,
    requests: d.requests,
    attendance: d.attendance,
    logs: d.logs,
    today: TODAY,
  })
  check('KPI task total matches rows', kpis.tasksTotal === d.tasks.length)
  check('KPI low stock matches aggregation', kpis.lowStockCount === low.length)
  check('KPI pending requests matches aggregation', kpis.pendingRequests === aging.length)
  check(
    'KPI budget matches raw sum',
    kpis.totalBudget === d.projects.reduce((s, p) => s + Number(p.budget ?? 0), 0),
  )
  check('KPI average progress is within 0-100', kpis.avgProgress >= 0 && kpis.avgProgress <= 100)

  console.log(
    `\n  headline: ${kpis.activeProjects}/${kpis.projectCount} active, ${kpis.avgProgress}% avg progress, ` +
      `${kpis.lowStockCount} to reorder, ${kpis.pendingRequests} requests pending, ` +
      `${kpis.tasksAwaitingVerification} awaiting verification, ${kpis.overdueProjects} past end date`,
  )
}

async function scopeTests() {
  console.log('\n--- Role-based scoping under RLS ---')

  const email = (label: string) => `qa+${label}.${STAMP}@kalyani-qa.test`

  async function makeUser(label: string) {
    const { data, error } = await admin.auth.admin.createUser({
      email: email(label),
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: `QA ${label}` },
    })
    if (error || !data.user) throw new Error(`createUser(${label}): ${error?.message}`)
    return data.user.id
  }

  async function signIn(label: string) {
    const client = createClient(URL, ANON, { auth: { persistSession: false } })
    const { error } = await client.auth.signInWithPassword({
      email: email(label),
      password: PASSWORD,
    })
    if (error) throw new Error(`signIn(${label}): ${error.message}`)
    return client
  }

  const ownerId = await makeUser('an-owner')
  const superId = await makeUser('an-super')

  // Two projects: the supervisor belongs to one of them only.
  const { data: mine } = await admin
    .from('projects')
    .insert({
      name: `ZZ QA TEMP analytics-mine ${STAMP}`,
      status: 'active',
      created_by: ownerId,
      budget: 1000,
    })
    .select('id')
    .single()
  const { data: other } = await admin
    .from('projects')
    .insert({
      name: `ZZ QA TEMP analytics-other ${STAMP}`,
      status: 'active',
      created_by: ownerId,
      budget: 2000,
    })
    .select('id')
    .single()
  if (!mine || !other) throw new Error('could not create temp projects')

  await admin
    .from('project_members')
    .insert({ project_id: mine.id, user_id: superId, role: 'supervisor' })

  const supervisor = await signIn('an-super')

  // The page derives its scope from this query.
  const { data: memberships } = await supervisor
    .from('project_members')
    .select('role, project_id, projects!inner(id, name)')
    .eq('user_id', superId)
  const visibleIds = (memberships ?? []).map((m) => m.project_id)
  check(
    'supervisor memberships only list their own project',
    visibleIds.length === 1 && visibleIds[0] === mine.id,
    `${visibleIds.length} membership(s)`,
  )
  check(
    'supervisor holds no owner/PM role, so no portfolio option',
    !(memberships ?? []).some((m) => m.role === 'owner' || m.role === 'project_manager'),
  )

  // Even asked directly for the other project, RLS must return nothing.
  const leaked = await loadScope(supervisor, [mine.id, other.id])
  check(
    'RLS hides the project the supervisor is not a member of',
    leaked.projects.length === 1 && leaked.projects[0].id === mine.id,
    `${leaked.projects.length} project(s) returned`,
  )
  check(
    'no foreign blocks leak',
    leaked.blocks.every((b) => b.project_id === mine.id),
  )
  check(
    'no foreign tasks leak',
    leaked.tasks.every((t) => t.project_id === mine.id),
  )
  check(
    'no foreign inventory leaks',
    leaked.inventory.every((i) => i.project_id === mine.id),
  )
  check(
    'no foreign logs leak',
    leaked.logs.every((l) => l.project_id === mine.id),
  )

  const kpis = computeKpis({
    projects: leaked.projects,
    tasks: leaked.tasks,
    inventory: leaked.inventory,
    requests: leaked.requests,
    attendance: leaked.attendance,
    logs: leaked.logs,
    today: TODAY,
  })
  check(
    'scoped budget excludes the other project',
    kpis.totalBudget === 1000,
    `₹${kpis.totalBudget}`,
  )

  // The owner of both projects gets the portfolio.
  const ownerClient = await signIn('an-owner')
  const { data: ownerMemberships } = await ownerClient
    .from('project_members')
    .select('role, project_id')
    .eq('user_id', ownerId)
  check(
    'owner sees both temp projects for a portfolio view',
    (ownerMemberships ?? []).filter((m) => [mine.id, other.id].includes(m.project_id)).length === 2,
    `${ownerMemberships?.length ?? 0} membership(s)`,
  )

  const ownerScope = await loadScope(
    ownerClient,
    (ownerMemberships ?? []).map((m) => m.project_id),
  )
  check(
    'owner scope aggregates more than one project',
    ownerScope.projects.length >= 2,
    `${ownerScope.projects.length} project(s)`,
  )

  // Supervisors may set milestone target dates (they own the site programme).
  const { data: block } = await admin
    .from('blocks')
    .insert({ project_id: mine.id, name: 'QA Block', sort_order: 0 })
    .select('id')
    .single()
  const { data: milestone } = await admin
    .from('milestones')
    .insert({ block_id: block!.id, name: 'QA Milestone', sort_order: 0, status: 'pending' })
    .select('id')
    .single()

  const { error: dateErr } = await supervisor
    .from('milestones')
    .update({ planned_start: TODAY, planned_end: TODAY })
    .eq('id', milestone!.id)
  check('supervisor can save milestone target dates', !dateErr, dateErr?.message ?? '')

  const { data: saved } = await admin
    .from('milestones')
    .select('planned_start, planned_end')
    .eq('id', milestone!.id)
    .single()
  check('target dates persisted', saved?.planned_end === TODAY, saved?.planned_end ?? 'null')

  const risk = milestoneRisk(
    [
      {
        id: milestone!.id,
        name: 'QA Milestone',
        block_id: block!.id,
        status: 'pending',
        progress_pct: 0,
        planned_start: TODAY,
        planned_end: TODAY,
        actual_end: null,
      },
    ],
    new Map([[block!.id, 'QA Block']]),
    TODAY,
  )
  check(
    'a milestone due today shows as due soon, not overdue',
    risk.dueSoon.length === 1 && risk.overdue.length === 0,
  )
}

async function cleanup() {
  console.log('\n--- Cleanup ---')

  const { data: temp } = await admin.from('projects').select('id').like('name', 'ZZ QA TEMP %')
  for (const { id } of temp ?? []) {
    await admin.from('daily_logs').delete().eq('project_id', id)
    await admin.from('project_documents').delete().eq('project_id', id)
    const { error } = await admin.from('projects').delete().eq('id', id)
    console.log(
      error ? `  project ${id} delete failed: ${error.message}` : `  temp project ${id} deleted`,
    )
  }

  const { data: users } = await admin.auth.admin.listUsers({ perPage: 200 })
  const temps = (users?.users ?? []).filter((u) => u.email?.endsWith('@kalyani-qa.test'))
  for (const u of temps) {
    const { error } = await admin.auth.admin.deleteUser(u.id)
    if (error) console.log(`  user ${u.email} delete failed: ${error.message}`)
  }
  console.log(`  ${temps.length} temp user(s) removed`)
}

async function main() {
  console.log('\n=== QA: analytics ===')
  await aggregationTests()
  await scopeTests()
  console.log(`\n=== ${passed} passed, ${failed} failed ===`)
}

main()
  .catch((err) => {
    console.error('\nFATAL:', err instanceof Error ? err.message : err)
    failed++
  })
  .finally(async () => {
    await cleanup()
    process.exit(failed > 0 ? 1 : 0)
  })
