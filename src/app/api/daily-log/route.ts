import { NextResponse, type NextRequest } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { z } from 'zod'
import type { UpdateTables } from '@/types/database'

/** Today in Asia/Kolkata as YYYY-MM-DD, matching the DB trigger's timezone. */
function todayInIndia(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/**
 * The daily_logs trigger raises a readable message for future-dated logs, but
 * as a database exception it would otherwise surface as a generic 500.
 */
function dbErrorResponse(message: string) {
  const isFutureDate = /dated in the future/i.test(message)
  return NextResponse.json({ error: message }, { status: isFutureDate ? 400 : 500 })
}

const submitSchema = z.object({
  project_id: z.string().uuid(),
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weather: z.string().max(200).optional().default(''),
  summary: z.string().max(5000).optional().default(''),
  status: z.enum(['draft', 'submitted']),
  attendance: z.array(
    z.object({
      worker_type: z.string().min(1),
      count: z.number().int().min(0),
      notes: z.string().optional(),
    }),
  ),
  work_entries: z.array(
    z.object({
      block_id: z.string().uuid().nullable(),
      milestone_id: z.string().uuid().nullable(),
      description: z.string().min(1),
    }),
  ),
})

const patchSchema = z.object({
  log_id: z.string().uuid(),
  status: z.enum(['draft', 'submitted', 'verified', 'approved']),
})

/**
 * Resolves every profile name referenced by a log — submitter, verifier,
 * approver, workflow actors and photo uploaders.
 *
 * The `profiles` SELECT policy only exposes your own row unless you are an
 * owner or project manager, so these names have to be read with the service
 * client. Access is gated on the caller being able to read the log itself,
 * which RLS restricts to project members.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = z
    .string()
    .uuid()
    .safeParse(request.nextUrl.searchParams.get('log_id') ?? '')

  if (!parsed.success) {
    return NextResponse.json({ error: 'A valid log_id is required' }, { status: 400 })
  }

  const logId = parsed.data

  const { data: log } = await supabase
    .from('daily_logs')
    .select('id, submitted_by, verified_by, approved_by')
    .eq('id', logId)
    .maybeSingle()

  if (!log) return NextResponse.json({ error: 'Log not found' }, { status: 404 })

  const service = await createServiceClient()

  const [events, photos] = await Promise.all([
    service.from('daily_log_events').select('actor_id').eq('daily_log_id', logId),
    service.from('daily_log_photos').select('uploaded_by').eq('daily_log_id', logId),
  ])

  const ids = new Set<string>()
  for (const id of [log.submitted_by, log.verified_by, log.approved_by]) {
    if (id) ids.add(id)
  }
  for (const event of events.data ?? []) {
    if (event.actor_id) ids.add(event.actor_id)
  }
  for (const photo of photos.data ?? []) {
    ids.add(photo.uploaded_by)
  }

  const names: Record<string, string> = {}

  if (ids.size > 0) {
    const { data: profiles, error } = await service
      .from('profiles')
      .select('id, full_name')
      .in('id', [...ids])

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    for (const profile of profiles ?? []) {
      names[profile.id] = profile.full_name.trim() || 'Unnamed user'
    }
  }

  return NextResponse.json({ names })
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: z.infer<typeof submitSchema>
  try {
    body = submitSchema.parse(await request.json())
  } catch (e) {
    const msg = e instanceof z.ZodError ? e.errors.map((x) => x.message).join(', ') : 'Invalid input'
    return NextResponse.json({ error: msg }, { status: 400 })
  }

  if (body.log_date > todayInIndia()) {
    return NextResponse.json(
      { error: 'A daily log cannot be dated in the future. Pick today or an earlier date.' },
      { status: 400 },
    )
  }

  const { data: existing } = await supabase
    .from('daily_logs')
    .select('id, status')
    .eq('project_id', body.project_id)
    .eq('log_date', body.log_date)
    .eq('submitted_by', user.id)
    .maybeSingle()

  let logId: string

  if (existing) {
    if (existing.status !== 'draft') {
      return NextResponse.json(
        { error: 'This log has already been submitted and cannot be edited.' },
        { status: 409 },
      )
    }

    const { error: logErr } = await supabase
      .from('daily_logs')
      .update({
        weather: body.weather,
        summary: body.summary,
        status: body.status,
      })
      .eq('id', existing.id)

    if (logErr) return dbErrorResponse(logErr.message)

    logId = existing.id

    await supabase.from('attendance_records').delete().eq('daily_log_id', logId)
    await supabase.from('daily_work_entries').delete().eq('daily_log_id', logId)
  } else {
    const { data: newLog, error: logErr } = await supabase
      .from('daily_logs')
      .insert({
        project_id: body.project_id,
        log_date: body.log_date,
        weather: body.weather,
        summary: body.summary,
        submitted_by: user.id,
        status: body.status,
      })
      .select('id')
      .single()

    if (logErr) return dbErrorResponse(logErr.message)
    logId = newLog.id
  }

  if (body.attendance.length > 0) {
    const attendanceRows = body.attendance.map((a) => ({
      daily_log_id: logId,
      worker_type: a.worker_type,
      count: a.count,
      notes: a.notes ?? null,
    }))

    const { error: attErr } = await supabase.from('attendance_records').insert(attendanceRows)
    if (attErr) return NextResponse.json({ error: attErr.message }, { status: 500 })
  }

  if (body.work_entries.length > 0) {
    const workRows = body.work_entries.map((w) => ({
      daily_log_id: logId,
      block_id: w.block_id,
      milestone_id: w.milestone_id,
      description: w.description,
    }))

    const { error: weErr } = await supabase.from('daily_work_entries').insert(workRows)
    if (weErr) return NextResponse.json({ error: weErr.message }, { status: 500 })
  }

  return NextResponse.json({ id: logId, status: body.status })
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: z.infer<typeof patchSchema>
  try {
    body = patchSchema.parse(await request.json())
  } catch {
    return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
  }

  const { data: log, error: logErr } = await supabase
    .from('daily_logs')
    .select('id, status, project_id')
    .eq('id', body.log_id)
    .single()

  if (logErr || !log) {
    return NextResponse.json({ error: 'Log not found' }, { status: 404 })
  }

  const allowed: Record<string, string[]> = {
    draft: ['submitted'],
    submitted: ['verified', 'draft'],
    verified: ['approved', 'draft'],
    approved: [],
  }

  if (!allowed[log.status]?.includes(body.status)) {
    return NextResponse.json(
      { error: `Cannot transition from '${log.status}' to '${body.status}'` },
      { status: 400 },
    )
  }

  const updates: UpdateTables<'daily_logs'> = { status: body.status }

  if (body.status === 'verified') updates.verified_by = user.id
  if (body.status === 'approved') updates.approved_by = user.id
  if (body.status === 'draft') {
    updates.verified_by = null
    updates.approved_by = null
  }

  const { error: updateErr } = await supabase
    .from('daily_logs')
    .update(updates)
    .eq('id', body.log_id)

  if (updateErr) return dbErrorResponse(updateErr.message)

  return NextResponse.json({ id: body.log_id, status: body.status })
}
