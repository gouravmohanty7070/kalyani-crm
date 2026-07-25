/**
 * End-to-end QA for the checklist hierarchy and the new role permissions.
 *
 * Signs in as real supervisor / site-incharge / owner users inside a throwaway
 * project so RLS and the database triggers are exercised exactly as they will be
 * in the app. Everything it creates is removed again in the finally block.
 *
 *   npx tsx scripts/qa-role-hierarchy.ts
 */
import { config } from 'dotenv'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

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
const created = { userIds: [] as string[], projectId: null as string | null }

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

async function makeUser(label: string) {
  const email = `qa+${label}.${STAMP}@kalyani-qa.test`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: `QA ${label}` },
  })
  if (error || !data.user) throw new Error(`createUser(${label}): ${error?.message}`)
  created.userIds.push(data.user.id)
  return data.user.id
}

async function signIn(label: string) {
  const client = createClient(URL, ANON, { auth: { persistSession: false } })
  const { error } = await client.auth.signInWithPassword({
    email: `qa+${label}.${STAMP}@kalyani-qa.test`,
    password: PASSWORD,
  })
  if (error) throw new Error(`signIn(${label}): ${error.message}`)
  return client
}

async function firstTaskId(client: SupabaseClient, milestoneId: string) {
  const { data } = await client
    .from('checklist_tasks')
    .select('id')
    .eq('milestone_id', milestoneId)
    .order('sort_order')
    .limit(1)
    .single()
  return data?.id as string
}

async function main() {
  console.log('\n=== QA: role hierarchy end to end ===\n')

  const ownerId = await makeUser('owner')
  const superId = await makeUser('super')
  const inchargeId = await makeUser('incharge')

  // Project creator becomes an owner member automatically.
  const { data: project, error: projErr } = await admin
    .from('projects')
    .insert({
      name: `ZZ QA TEMP ${STAMP}`,
      status: 'active',
      created_by: ownerId,
    })
    .select('id')
    .single()
  if (projErr || !project) throw new Error(`create project: ${projErr?.message}`)
  created.projectId = project.id

  await admin.from('project_members').insert([
    { project_id: project.id, user_id: superId, role: 'supervisor' },
    { project_id: project.id, user_id: inchargeId, role: 'site_incharge' },
  ])

  const supervisor = await signIn('super')
  const incharge = await signIn('incharge')

  // ---------------------------------------------------------------
  console.log('#9 Supervisor can build out the site structure')

  const { data: blockId, error: blockErr } = await supervisor.rpc('create_block_with_defaults', {
    p_project_id: project.id,
    p_block_name: 'QA Block',
    p_sort_order: 0,
  })
  check('supervisor can create a block (with default milestones)', !blockErr && !!blockId, blockErr?.message ?? '')

  const { data: milestone, error: msErr } = await supervisor
    .from('milestones')
    .insert({ block_id: blockId as string, name: 'QA Milestone', sort_order: 99, status: 'pending' })
    .select('id')
    .single()
  check('supervisor can create a milestone', !msErr && !!milestone, msErr?.message ?? '')

  const { data: task, error: taskErr } = await supervisor
    .from('checklist_tasks')
    .insert({ milestone_id: milestone!.id, title: 'QA Task', sort_order: 0, status: 'pending' })
    .select('id')
    .single()
  check('supervisor can create a checklist task', !taskErr && !!task, taskErr?.message ?? '')

  const { error: delErr } = await supervisor.from('checklist_tasks').delete().eq('id', task!.id)
  const { data: stillThere } = await supervisor
    .from('checklist_tasks')
    .select('id')
    .eq('id', task!.id)
    .maybeSingle()
  check(
    'supervisor CANNOT delete a task',
    !!stillThere,
    delErr ? delErr.message.slice(0, 50) : 'blocked silently by RLS (row survived)',
  )

  const { error: msDelErr } = await supervisor.from('milestones').delete().eq('id', milestone!.id)
  const { data: msStillThere } = await supervisor
    .from('milestones')
    .select('id')
    .eq('id', milestone!.id)
    .maybeSingle()
  check('supervisor CANNOT delete a milestone', !!msStillThere, msDelErr?.message.slice(0, 50) ?? '')

  // ---------------------------------------------------------------
  console.log('\n#8 Two-step sign-off')

  const templateTaskId = await firstTaskId(supervisor, (
    await supervisor.from('milestones').select('id').eq('block_id', blockId as string).order('sort_order').limit(1).single()
  ).data!.id)

  const { error: ongoingErr } = await supervisor
    .from('checklist_tasks')
    .update({ status: 'ongoing' })
    .eq('id', templateTaskId)
  check('supervisor CAN mark a task in progress', !ongoingErr, ongoingErr?.message ?? '')

  const { data: markedRow } = await admin
    .from('checklist_tasks')
    .select('status, marked_by, marked_at, verified_by')
    .eq('id', templateTaskId)
    .single()
  check('marked_by is stamped with the supervisor', markedRow?.marked_by === superId)
  check('marked_at is stamped', !!markedRow?.marked_at)
  check('verified_by is still empty', markedRow?.verified_by === null)

  const { error: completeErr } = await supervisor
    .from('checklist_tasks')
    .update({ status: 'completed' })
    .eq('id', templateTaskId)
  check(
    'supervisor CANNOT complete/verify a task',
    !!completeErr,
    completeErr ? completeErr.message.slice(0, 60) : 'UPDATE unexpectedly succeeded',
  )

  const { data: afterAttempt } = await admin
    .from('checklist_tasks')
    .select('status')
    .eq('id', templateTaskId)
    .single()
  check('task is still "ongoing" after the blocked attempt', afterAttempt?.status === 'ongoing')

  const { error: inchargeErr } = await incharge
    .from('checklist_tasks')
    .update({ status: 'completed' })
    .eq('id', templateTaskId)
  check('site incharge CAN verify and complete', !inchargeErr, inchargeErr?.message ?? '')

  const { data: verifiedRow } = await admin
    .from('checklist_tasks')
    .select('status, verified_by, verified_at, marked_by')
    .eq('id', templateTaskId)
    .single()
  check('status is completed', verifiedRow?.status === 'completed')
  check('verified_by is the site incharge', verifiedRow?.verified_by === inchargeId)
  check('verified_at is stamped', !!verifiedRow?.verified_at)
  check('marked_by is preserved from the supervisor', verifiedRow?.marked_by === superId)

  // ---------------------------------------------------------------
  console.log('\n#6 The owner actually gets notified')

  const { data: ownerNotifs } = await admin
    .from('notifications')
    .select('type, title')
    .eq('recipient_id', ownerId)
    .eq('project_id', project.id)

  const types = (ownerNotifs ?? []).map((n) => n.type)
  check('owner received notifications at all', (ownerNotifs?.length ?? 0) > 0, `${ownerNotifs?.length ?? 0} rows`)
  check('owner notified when work was marked in progress', types.includes('task_in_progress'))
  check('owner notified when work was verified', types.includes('task_completed'))

  const { data: actorNotifs } = await admin
    .from('notifications')
    .select('id')
    .eq('recipient_id', superId)
    .eq('type', 'task_in_progress')
  check('the actor is not notified about their own action', (actorNotifs?.length ?? 0) === 0)

  // ---------------------------------------------------------------
  console.log('\n#13/#17 Teammates can resolve each other\'s names')

  const { data: teammate, error: teammateErr } = await supervisor
    .from('profiles')
    .select('id, full_name')
    .eq('id', inchargeId)
    .maybeSingle()
  check(
    'supervisor can read a teammate profile name',
    !!teammate?.full_name,
    teammateErr?.message ?? teammate?.full_name ?? 'null',
  )

  const { data: stranger } = await supervisor
    .from('profiles')
    .select('id')
    .not('id', 'in', `(${[superId, ownerId, inchargeId].join(',')})`)
    .limit(1)
    .maybeSingle()
  check('supervisor still cannot read unrelated profiles', !stranger)

  // ---------------------------------------------------------------
  console.log('\n#4 Project documents')

  const { data: doc, error: docErr } = await supervisor
    .from('project_documents')
    .insert({
      project_id: project.id,
      name: 'qa-drawing.pdf',
      storage_path: `${project.id}/qa-${STAMP}.pdf`,
      mime_type: 'application/pdf',
      size_bytes: 1024,
      uploaded_by: superId,
    })
    .select('id')
    .single()
  check('supervisor can register a project document', !docErr && !!doc, docErr?.message ?? '')

  const { data: docNotif } = await admin
    .from('notifications')
    .select('id')
    .eq('recipient_id', ownerId)
    .eq('type', 'document_uploaded')
  check('owner notified about the new document', (docNotif?.length ?? 0) > 0)

  // ---------------------------------------------------------------
  console.log('\n#14 Future-dated daily logs')

  const future = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  const { error: futureErr } = await supervisor.from('daily_logs').insert({
    project_id: project.id,
    log_date: future,
    submitted_by: superId,
    status: 'draft',
  })
  check('future-dated log rejected', !!futureErr, futureErr?.message.slice(0, 60) ?? 'insert succeeded')

  const today = new Date().toISOString().slice(0, 10)
  const { data: todayLog, error: todayErr } = await supervisor
    .from('daily_logs')
    .insert({ project_id: project.id, log_date: today, submitted_by: superId, status: 'submitted' })
    .select('id, submitted_at')
    .single()
  check("today's log accepted", !todayErr && !!todayLog, todayErr?.message ?? '')
  check('#12 submitted_at auto-stamped', !!todayLog?.submitted_at, todayLog?.submitted_at ?? '')

  if (todayLog) {
    const { data: events } = await supervisor
      .from('daily_log_events')
      .select('from_status, to_status, actor_id, created_at')
      .eq('daily_log_id', todayLog.id)
      .order('created_at')
    check('#16 workflow history recorded on submit', (events?.length ?? 0) > 0, `${events?.length ?? 0} event(s)`)

    await incharge.from('daily_logs').update({ status: 'verified' }).eq('id', todayLog.id)
    const { data: afterVerify } = await admin
      .from('daily_logs')
      .select('status, verified_at, verified_by')
      .eq('id', todayLog.id)
      .single()
    check('#12 verified_at auto-stamped', !!afterVerify?.verified_at)
    check('verified_by resolved to the site incharge', afterVerify?.verified_by === inchargeId)

    const { data: events2 } = await admin
      .from('daily_log_events')
      .select('from_status, to_status')
      .eq('daily_log_id', todayLog.id)
      .order('created_at')
    check(
      '#16 history captured the verify transition',
      events2?.some((e) => e.from_status === 'submitted' && e.to_status === 'verified') ?? false,
      (events2 ?? []).map((e) => `${e.from_status ?? 'new'}->${e.to_status}`).join(', '),
    )
  }

  // ---------------------------------------------------------------
  console.log('\n#7/#10/#15 Storage uploads actually succeed')

  // Smallest possible valid PNG.
  const pngBytes = Uint8Array.from(
    atob(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AARAABAAB4AQIAAAAASUVORK5CYII=',
    ),
    (c) => c.charCodeAt(0),
  )
  const png = new Blob([pngBytes], { type: 'image/png' })

  const taskPhotoPath = `${superId}/${templateTaskId}/qa-${STAMP}.png`
  const { error: photoUploadErr } = await supervisor.storage
    .from('task-photos')
    .upload(taskPhotoPath, png, { contentType: 'image/png', upsert: false })
  check('supervisor can upload to task-photos', !photoUploadErr, photoUploadErr?.message ?? '')

  if (!photoUploadErr) {
    const { error: photoRowErr } = await supervisor.from('task_photos').insert({
      task_id: templateTaskId,
      storage_path: taskPhotoPath,
      uploaded_by: superId,
    })
    check('supervisor can record the task photo row', !photoRowErr, photoRowErr?.message ?? '')

    const { data: readBack } = await incharge
      .from('task_photos')
      .select('id, profiles(full_name)')
      .eq('task_id', templateTaskId)

    // The untyped client models the embed as an array; normalise both shapes.
    const embedded = readBack?.[0]?.profiles as
      | { full_name?: string }
      | { full_name?: string }[]
      | null
      | undefined
    const uploaderName = Array.isArray(embedded) ? embedded[0]?.full_name : embedded?.full_name
    check('teammate can see the photo with the uploader name', !!uploaderName, uploaderName ?? 'null')

    const { error: rmErr } = await supervisor.storage.from('task-photos').remove([taskPhotoPath])
    check('uploader can delete their own task photo', !rmErr, rmErr?.message ?? '')
  }

  const docPath = `${project.id}/qa-${STAMP}.png`
  const { error: docUploadErr } = await supervisor.storage
    .from('project-documents')
    .upload(docPath, png, { contentType: 'image/png', upsert: false })
  check('supervisor can upload to project-documents', !docUploadErr, docUploadErr?.message ?? '')

  if (!docUploadErr) {
    const { data: signed, error: signErr } = await incharge.storage
      .from('project-documents')
      .createSignedUrl(docPath, 60)
    check('teammate can sign a URL for a private document', !signErr && !!signed?.signedUrl, signErr?.message ?? '')
    await supervisor.storage.from('project-documents').remove([docPath])
  }

  if (todayLog) {
    const logPhotoPath = `${superId}/${todayLog.id}/qa-${STAMP}.png`
    const { error: logPhotoErr } = await supervisor.storage
      .from('daily-log-photos')
      .upload(logPhotoPath, png, { contentType: 'image/png', upsert: false })
    check('supervisor can upload a daily-log site photo', !logPhotoErr, logPhotoErr?.message ?? '')

    if (!logPhotoErr) {
      const { error: logPhotoRowErr } = await supervisor.from('daily_log_photos').insert({
        daily_log_id: todayLog.id,
        storage_path: logPhotoPath,
        uploaded_by: superId,
      })
      check('daily_log_photos row accepted', !logPhotoRowErr, logPhotoRowErr?.message ?? '')
      await supervisor.storage.from('daily-log-photos').remove([logPhotoPath])
    }
  }

  console.log(`\n=== ${passed} passed, ${failed} failed ===`)
}

async function cleanup() {
  console.log('\n=== Cleanup ===')

  // Sweep this run *and* anything a previously aborted run left behind.
  const { data: tempProjects } = await admin
    .from('projects')
    .select('id')
    .like('name', 'ZZ QA TEMP %')

  for (const { id } of tempProjects ?? []) {
    // daily_logs has no ON DELETE CASCADE on project_id, so it must go first.
    await admin.from('daily_logs').delete().eq('project_id', id)
    await admin.from('project_documents').delete().eq('project_id', id)
    const { error } = await admin.from('projects').delete().eq('id', id)
    console.log(error ? `  project ${id} delete failed: ${error.message}` : `  temp project ${id} deleted`)
  }

  const { data: allUsers } = await admin.auth.admin.listUsers({ perPage: 200 })
  const tempUsers = (allUsers?.users ?? []).filter((u) => u.email?.endsWith('@kalyani-qa.test'))

  let deleted = 0
  for (const user of tempUsers) {
    const { error } = await admin.auth.admin.deleteUser(user.id)
    if (error) console.log(`  user ${user.email} delete failed: ${error.message}`)
    else deleted++
  }
  console.log(`  ${deleted}/${tempUsers.length} temp users deleted`)

  const { count: projects } = await admin.from('projects').select('*', { count: 'exact', head: true })
  const { count: profiles } = await admin.from('profiles').select('*', { count: 'exact', head: true })
  console.log(`  projects now: ${projects} (baseline 11), profiles now: ${profiles} (baseline 6)`)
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
