import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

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

  const client = supabase as any

  // Check for existing log for same project+date+user
  const { data: existing } = await client
    .from('daily_logs')
    .select('id, status')
    .eq('project_id', body.project_id)
    .eq('log_date', body.log_date)
    .eq('submitted_by', user.id)
    .maybeSingle()

  let logId: string

  if (existing) {
    // Can only update if current status is 'draft'
    if (existing.status !== 'draft') {
      return NextResponse.json(
        { error: 'This log has already been submitted and cannot be edited.' },
        { status: 409 },
      )
    }

    // Update existing log
    const { error: logErr } = await client
      .from('daily_logs')
      .update({
        weather: body.weather,
        summary: body.summary,
        status: body.status,
      })
      .eq('id', existing.id)

    if (logErr) return NextResponse.json({ error: logErr.message }, { status: 500 })

    logId = existing.id

    // Clear old attendance & work entries (cascade won't help here — we need explicit delete)
    await client.from('attendance_records').delete().eq('daily_log_id', logId)
    await client.from('daily_work_entries').delete().eq('daily_log_id', logId)
  } else {
    // Create new log
    const { data: newLog, error: logErr } = await client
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

    if (logErr) return NextResponse.json({ error: logErr.message }, { status: 500 })
    logId = newLog.id
  }

  // Insert attendance records
  if (body.attendance.length > 0) {
    const attendanceRows = body.attendance.map((a) => ({
      daily_log_id: logId,
      worker_type: a.worker_type,
      count: a.count,
      notes: a.notes ?? null,
    }))

    const { error: attErr } = await client.from('attendance_records').insert(attendanceRows)
    if (attErr) return NextResponse.json({ error: attErr.message }, { status: 500 })
  }

  // Insert work entries
  if (body.work_entries.length > 0) {
    const workRows = body.work_entries.map((w) => ({
      daily_log_id: logId,
      block_id: w.block_id,
      milestone_id: w.milestone_id,
      description: w.description,
    }))

    const { error: weErr } = await client.from('daily_work_entries').insert(workRows)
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

  const client = supabase as any

  // Fetch the log
  const { data: log, error: logErr } = await client
    .from('daily_logs')
    .select('id, status, project_id')
    .eq('id', body.log_id)
    .single()

  if (logErr || !log) {
    return NextResponse.json({ error: 'Log not found' }, { status: 404 })
  }

  // Validate transition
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

  const updates: Record<string, unknown> = { status: body.status }

  if (body.status === 'verified') updates.verified_by = user.id
  if (body.status === 'approved') updates.approved_by = user.id
  if (body.status === 'draft') {
    updates.verified_by = null
    updates.approved_by = null
  }

  const { error: updateErr } = await client
    .from('daily_logs')
    .update(updates)
    .eq('id', body.log_id)

  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 500 })

  return NextResponse.json({ id: body.log_id, status: body.status })
}
