/**
 * Data integrity QA + report.
 *
 * Two halves:
 *   1. DESTRUCTIVE-SAFE cascade test in a throwaway project. Creates one row in
 *      every child table, deletes the project, and asserts nothing is left
 *      behind and nothing blocks the delete.
 *   2. READ-ONLY report over real data: row counts, orphan rows, rows whose
 *      author is missing, and storage files with no database row.
 *
 *   npx tsx scripts/qa-data-integrity.ts
 *   npx tsx scripts/qa-data-integrity.ts --report-only
 */
import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'

config({ path: '.env.local' })

if (typeof globalThis.WebSocket === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(globalThis as any).WebSocket = class {}
}

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!
const REPORT_ONLY = process.argv.includes('--report-only')

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } })

const STAMP = Date.now()
const created = { projectId: null as string | null, userIds: [] as string[] }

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

async function count(table: string, column: string, value: string): Promise<number> {
  const { count: n } = await admin
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq(column, value)
  return n ?? 0
}

// ---------------------------------------------------------------
// 1. Cascade test
// ---------------------------------------------------------------
async function cascadeTest() {
  console.log('\n=== Cascade test (throwaway project) ===\n')

  const email = `qa+integrity.${STAMP}@kalyani-qa.test`
  const { data: userData, error: userErr } = await admin.auth.admin.createUser({
    email,
    password: `QaPass!${STAMP}`,
    email_confirm: true,
    user_metadata: { full_name: 'QA Integrity' },
  })
  if (userErr || !userData.user) throw new Error(`createUser: ${userErr?.message}`)
  const userId = userData.user.id
  created.userIds.push(userId)

  const { data: project, error: projErr } = await admin
    .from('projects')
    .insert({ name: `ZZ QA INTEGRITY ${STAMP}`, status: 'active', created_by: userId })
    .select('id')
    .single()
  if (projErr || !project) throw new Error(`create project: ${projErr?.message}`)
  created.projectId = project.id

  // Structure
  const { data: block } = await admin
    .from('blocks')
    .insert({ project_id: project.id, name: 'QA Block', sort_order: 0 })
    .select('id')
    .single()
  const { data: milestone } = await admin
    .from('milestones')
    .insert({ block_id: block!.id, name: 'QA Milestone', sort_order: 0 })
    .select('id')
    .single()
  const { data: task } = await admin
    .from('checklist_tasks')
    .insert({ milestone_id: milestone!.id, title: 'QA Task', sort_order: 0 })
    .select('id')
    .single()

  // Inventory + transaction
  const { data: material } = await admin.from('materials').select('id').limit(1).single()
  const { data: inventory } = await admin
    .from('project_inventory')
    .insert({ project_id: project.id, material_id: material!.id, available_qty: 10 })
    .select('id')
    .single()
  const { data: txn } = await admin
    .from('material_transactions')
    .insert({
      project_inventory_id: inventory!.id,
      type: 'received',
      quantity: 10,
      block_id: block!.id,
      milestone_id: milestone!.id,
      logged_by: userId,
    })
    .select('id')
    .single()

  // The row that used to block project deletion.
  const { data: pr, error: prErr } = await admin
    .from('purchase_requests')
    .insert({
      project_id: project.id,
      material_id: material!.id,
      quantity: 5,
      requested_by: userId,
    })
    .select('id')
    .single()
  check('purchase request created', !prErr && !!pr, prErr?.message ?? '')

  // Daily log + children
  const { data: log, error: logErr } = await admin
    .from('daily_logs')
    .insert({
      project_id: project.id,
      log_date: new Date().toISOString().slice(0, 10),
      submitted_by: userId,
      status: 'draft',
      summary: 'QA integrity log',
    })
    .select('id')
    .single()
  check('daily log created', !logErr && !!log, logErr?.message ?? '')

  if (log) {
    await admin
      .from('attendance_records')
      .insert({ daily_log_id: log.id, worker_type: 'mason', count: 3 })
    await admin.from('daily_work_entries').insert({
      daily_log_id: log.id,
      block_id: block!.id,
      milestone_id: milestone!.id,
      description: 'QA work entry',
    })
  }

  await admin.from('project_documents').insert({
    project_id: project.id,
    name: 'QA Doc',
    storage_path: `${project.id}/qa.pdf`,
    uploaded_by: userId,
    mime_type: 'application/pdf',
    size_bytes: 10,
  })

  // ---- Deleting a block must not be blocked by transactions / work entries
  const { error: blockDelErr } = await admin.from('blocks').delete().eq('id', block!.id)
  check('block delete no longer blocked', !blockDelErr, blockDelErr?.message ?? '')

  const { data: txnAfter } = await admin
    .from('material_transactions')
    .select('block_id, milestone_id')
    .eq('id', txn!.id)
    .maybeSingle()
  check(
    'transaction survives block delete with block_id nulled',
    !!txnAfter && txnAfter.block_id === null && txnAfter.milestone_id === null,
    JSON.stringify(txnAfter),
  )
  check('task removed with its block', (await count('checklist_tasks', 'id', task!.id)) === 0)

  // ---- Deleting the project must now succeed and take everything with it
  const { error: delErr } = await admin.from('projects').delete().eq('id', project.id)
  check('project delete succeeds', !delErr, delErr?.message ?? '')

  if (!delErr) {
    created.projectId = null
    const leftovers = await Promise.all([
      count('purchase_requests', 'project_id', project.id),
      count('daily_logs', 'project_id', project.id),
      count('project_inventory', 'project_id', project.id),
      count('project_documents', 'project_id', project.id),
      count('blocks', 'project_id', project.id),
      count('project_members', 'project_id', project.id),
    ])
    const names = [
      'purchase_requests',
      'daily_logs',
      'project_inventory',
      'project_documents',
      'blocks',
      'project_members',
    ]
    leftovers.forEach((n, i) => check(`${names[i]} cleaned up`, n === 0, `${n} rows left`))

    const { count: txnLeft } = await admin
      .from('material_transactions')
      .select('id', { count: 'exact', head: true })
      .eq('id', txn!.id)
    check('material_transactions cleaned up via inventory', (txnLeft ?? 0) === 0)

    if (log) {
      const attendanceLeft = await count('attendance_records', 'daily_log_id', log.id)
      const entriesLeft = await count('daily_work_entries', 'daily_log_id', log.id)
      check('attendance_records cleaned up', attendanceLeft === 0, `${attendanceLeft} left`)
      check('daily_work_entries cleaned up', entriesLeft === 0, `${entriesLeft} left`)
    }
  }
}

// ---------------------------------------------------------------
// 2. Read-only report
// ---------------------------------------------------------------
const TABLES = [
  'profiles',
  'projects',
  'project_members',
  'blocks',
  'milestones',
  'checklist_tasks',
  'task_photos',
  'materials',
  'project_inventory',
  'material_transactions',
  'purchase_requests',
  'daily_logs',
  'attendance_records',
  'daily_work_entries',
  'daily_log_events',
  'daily_log_photos',
  'project_documents',
  'notifications',
  'push_subscriptions',
]

async function report() {
  console.log('\n=== Row counts ===\n')
  for (const table of TABLES) {
    const { count: n, error } = await admin
      .from(table)
      .select('*', { count: 'exact', head: true })
    console.log(`  ${table.padEnd(24)} ${error ? `ERROR ${error.message}` : n}`)
  }

  console.log('\n=== Orphan check ===\n')

  // Parent ids present in the database, used to spot children pointing nowhere.
  async function ids(table: string): Promise<Set<string>> {
    const out = new Set<string>()
    let from = 0
    const page = 1000
    for (;;) {
      const { data } = await admin
        .from(table)
        .select('id')
        .range(from, from + page - 1)
      if (!data || data.length === 0) break
      data.forEach((r) => out.add((r as { id: string }).id))
      if (data.length < page) break
      from += page
    }
    return out
  }

  const [projectIds, blockIds, milestoneIds, profileIds, logIds] = await Promise.all([
    ids('projects'),
    ids('blocks'),
    ids('milestones'),
    ids('profiles'),
    ids('daily_logs'),
  ])

  async function orphans(
    table: string,
    column: string,
    parents: Set<string>,
  ): Promise<number> {
    const { data } = await admin.from(table).select(`id, ${column}`)
    const rows = (data ?? []) as unknown as Record<string, string | null>[]
    return rows.filter((r) => r[column] !== null && !parents.has(r[column] as string)).length
  }

  const orphanChecks: [string, string, Set<string>][] = [
    ['blocks', 'project_id', projectIds],
    ['milestones', 'block_id', blockIds],
    ['checklist_tasks', 'milestone_id', milestoneIds],
    ['project_members', 'project_id', projectIds],
    ['project_members', 'user_id', profileIds],
    ['project_inventory', 'project_id', projectIds],
    ['purchase_requests', 'project_id', projectIds],
    ['daily_logs', 'project_id', projectIds],
    ['daily_logs', 'submitted_by', profileIds],
    ['attendance_records', 'daily_log_id', logIds],
    ['daily_work_entries', 'daily_log_id', logIds],
    ['material_transactions', 'block_id', blockIds],
    ['material_transactions', 'milestone_id', milestoneIds],
    ['material_transactions', 'logged_by', profileIds],
    ['notifications', 'recipient_id', profileIds],
    ['project_documents', 'project_id', projectIds],
  ]

  for (const [table, column, parents] of orphanChecks) {
    const n = await orphans(table, column, parents)
    check(`${table}.${column} has no orphans`, n === 0, n > 0 ? `${n} orphan rows` : '')
  }

  console.log('\n=== Storage vs database ===\n')

  // Avatars: every file should belong to a live profile folder.
  const { data: avatarFolders } = await admin.storage.from('avatars').list('')
  const orphanAvatarFolders = (avatarFolders ?? []).filter(
    (f) => f.name && !profileIds.has(f.name),
  )
  check(
    'no avatar folders for deleted users',
    orphanAvatarFolders.length === 0,
    orphanAvatarFolders.map((f) => f.name).join(', '),
  )

  // Documents: every project-documents folder should map to a live project.
  const { data: docFolders } = await admin.storage.from('project-documents').list('')
  const orphanDocFolders = (docFolders ?? []).filter((f) => f.name && !projectIds.has(f.name))
  check(
    'no document folders for deleted projects',
    orphanDocFolders.length === 0,
    orphanDocFolders.length > 0
      ? `${orphanDocFolders.length} folders: ${orphanDocFolders.map((f) => f.name).join(', ')}`
      : '',
  )

  console.log('\n=== Push readiness ===\n')
  const { count: subs } = await admin
    .from('push_subscriptions')
    .select('id', { count: 'exact', head: true })
  console.log(
    `  ${subs ?? 0} device(s) subscribed to phone alerts${
      (subs ?? 0) === 0 ? ' — nobody has tapped "Allow notifications" yet' : ''
    }`,
  )
}

async function cleanup() {
  if (created.projectId) {
    await admin.from('projects').delete().eq('id', created.projectId)
  }
  for (const id of created.userIds) {
    await admin.auth.admin.deleteUser(id)
  }

  // Sweep leftovers from any earlier failed run.
  const { data: stale } = await admin
    .from('projects')
    .select('id')
    .like('name', 'ZZ QA INTEGRITY %')
  for (const p of stale ?? []) {
    await admin.from('projects').delete().eq('id', p.id)
    console.log(`  swept stale QA project ${p.id}`)
  }
}

async function main() {
  if (!REPORT_ONLY) await cascadeTest()
  await report()
}

main()
  .catch((err) => {
    failed++
    console.error('\nFATAL', err)
  })
  .finally(async () => {
    if (!REPORT_ONLY) {
      console.log('\nCleaning up…')
      await cleanup().catch((e) => console.error('cleanup failed', e))
    }
    console.log(`\n=== ${passed} passed, ${failed} failed ===\n`)
    process.exit(failed > 0 ? 1 : 0)
  })
