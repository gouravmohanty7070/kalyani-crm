/**
 * QA verification for the ERP revision migrations (00012 - 00017).
 * Read-only except for clearly-labelled temporary rows that are cleaned up.
 *
 *   npx tsx scripts/verify-revisions.ts
 */
import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'

config({ path: '.env.local' })

if (typeof globalThis.WebSocket === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(globalThis as any).WebSocket = class {}
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(url, key, { auth: { persistSession: false } })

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

async function tableExists(table: string) {
  const { error } = await supabase.from(table).select('*', { head: true, count: 'exact' })
  return !error
}

async function columnExists(table: string, column: string) {
  const { error } = await supabase.from(table).select(column).limit(1)
  return !error
}

async function main() {
  console.log('\n=== Revision migration verification ===\n')

  console.log('#4 Project documents')
  check('project_documents table exists', await tableExists('project_documents'))
  const { data: buckets } = await supabase.storage.listBuckets()
  const docBucket = buckets?.find((b) => b.id === 'project-documents')
  check('project-documents bucket exists', !!docBucket)
  check('project-documents bucket is private', docBucket?.public === false)

  console.log('\n#8 Task verification hierarchy')
  for (const col of ['marked_by', 'marked_at', 'verified_by', 'verified_at']) {
    check(`checklist_tasks.${col} exists`, await columnExists('checklist_tasks', col))
  }

  console.log('\n#12/#16 Daily log workflow')
  for (const col of ['submitted_at', 'verified_at', 'approved_at']) {
    check(`daily_logs.${col} exists`, await columnExists('daily_logs', col))
  }
  check('daily_log_events table exists', await tableExists('daily_log_events'))
  check('daily_log_photos table exists', await tableExists('daily_log_photos'))
  const { count: submittedStamped } = await supabase
    .from('daily_logs')
    .select('*', { count: 'exact', head: true })
    .neq('status', 'draft')
    .not('submitted_at', 'is', null)
  check('existing submitted logs were backfilled', (submittedStamped ?? 0) > 0, `${submittedStamped} rows`)

  console.log('\n#6 Owner notifications')
  const { data: owners } = await supabase
    .from('project_members')
    .select('user_id, project_id')
    .eq('role', 'owner')
    .limit(1)
  const owner = owners?.[0]
  check('an owner membership exists to test with', !!owner)

  if (owner) {
    // Simulate a trigger-authored notification for an owner.
    const { data: inserted, error: insErr } = await supabase
      .from('notifications')
      .insert({
        project_id: owner.project_id,
        recipient_id: owner.user_id,
        type: 'task_in_progress',
        category: 'progress',
        title: '[QA] verification probe',
        body: 'Temporary row created by verify-revisions.ts',
        metadata: { qa: true },
      })
      .select('id')
      .single()

    check('new notification_type task_in_progress accepted', !insErr, insErr?.message ?? '')

    if (inserted) {
      const { count: unread } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('recipient_id', owner.user_id)
        .eq('is_read', false)
      check('owner can now have unread notifications', (unread ?? 0) > 0, `${unread} unread`)

      await supabase.from('notifications').delete().eq('id', inserted.id)
      const { count: leftover } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('id', inserted.id)
      check('QA probe row cleaned up', (leftover ?? 0) === 0)
    }
  }

  // New enum values must all be accepted.
  const { error: docTypeErr } = await supabase.from('notifications').insert({
    project_id: owner?.project_id ?? null,
    recipient_id: owner?.user_id ?? '00000000-0000-0000-0000-000000000000',
    type: 'document_uploaded',
    category: 'documents',
    title: '[QA] enum probe',
    body: 'probe',
  })
  check('document_uploaded + documents enum values accepted', !docTypeErr, docTypeErr?.message ?? '')
  await supabase.from('notifications').delete().eq('title', '[QA] enum probe')

  console.log('\n#14 Future dates rejected')
  const { data: anyLog } = await supabase
    .from('daily_logs')
    .select('id, project_id, submitted_by, log_date')
    .limit(1)
    .single()

  if (anyLog) {
    const future = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
    const { error: futureErr } = await supabase.from('daily_logs').insert({
      project_id: anyLog.project_id,
      log_date: future,
      submitted_by: anyLog.submitted_by,
      status: 'draft',
    })
    check(
      'future-dated daily log is rejected by the database',
      !!futureErr,
      futureErr ? futureErr.message.slice(0, 70) : 'INSERT unexpectedly succeeded',
    )
    if (!futureErr) {
      await supabase.from('daily_logs').delete().eq('log_date', future)
    }
  }

  console.log('\n#17 Material transaction detail columns')
  check('material_transactions.block_id exists', await columnExists('material_transactions', 'block_id'))
  check('material_transactions.milestone_id exists', await columnExists('material_transactions', 'milestone_id'))

  console.log('\n=== Data integrity ===')
  const expected: Record<string, number> = {
    profiles: 6,
    projects: 11,
    blocks: 14,
    milestones: 87,
    checklist_tasks: 580,
    daily_logs: 10,
  }
  for (const [table, want] of Object.entries(expected)) {
    const { count } = await supabase.from(table).select('*', { count: 'exact', head: true })
    check(`${table} row count unchanged`, count === want, `${count} (expected ${want})`)
  }

  console.log(`\n=== ${passed} passed, ${failed} failed ===\n`)
  process.exit(failed > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
