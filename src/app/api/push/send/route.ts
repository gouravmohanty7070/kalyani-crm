import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { notificationHref } from '@/lib/notifications'
import webpush from 'web-push'

let vapidInitialized = false

function ensureVapid() {
  if (vapidInitialized) return
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) {
    throw new Error('VAPID keys not configured')
  }
  webpush.setVapidDetails('mailto:admin@kalyani-crm.vercel.app', publicKey, privateKey)
  vapidInitialized = true
}

function isAuthorized(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ')) return false
  const token = authHeader.slice('Bearer '.length)

  // Prefer a dedicated webhook secret so the DB trigger never needs the
  // service-role key. Fall back to the service role for scripts / admin use.
  const webhookSecret = process.env.PUSH_WEBHOOK_SECRET
  if (webhookSecret && token === webhookSecret) return true
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && token === process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return true
  }
  return false
}

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    ensureVapid()
  } catch {
    return NextResponse.json({ error: 'Push not configured' }, { status: 503 })
  }

  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()

  // Accept either the flat payload from the DB trigger / scripts, or a
  // notification row shape (Supabase Database Webhook).
  const record = body.record ?? body
  const userId: string | undefined = body.userId ?? record.recipient_id
  const title: string | undefined = body.title ?? record.title
  const text: string = body.body ?? record.body ?? ''
  const url: string =
    body.url ??
    notificationHref({
      project_id: record.project_id,
      metadata: record.metadata ?? body.metadata ?? {},
    })

  if (!userId || !title) {
    return NextResponse.json({ error: 'userId and title required' }, { status: 400 })
  }

  const supabase = await createServiceClient()

  const { data: subscriptions, error } = await supabase
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth')
    .eq('user_id', userId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  if (!subscriptions || subscriptions.length === 0) {
    return NextResponse.json({ sent: 0 })
  }

  const payload = JSON.stringify({
    title,
    body: text,
    url,
    tag: record.id ? `notif-${record.id}` : undefined,
  })

  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        payload,
      ),
    ),
  )

  const failedIndexes: number[] = []
  results.forEach((r, i) => {
    if (r.status === 'rejected') failedIndexes.push(i)
  })

  if (failedIndexes.length > 0) {
    const expiredEndpoints = failedIndexes
      .map((i) => {
        const err = (results[i] as PromiseRejectedResult).reason as { statusCode?: number }
        if (err?.statusCode === 410 || err?.statusCode === 404) {
          return subscriptions[i].endpoint
        }
        return null
      })
      .filter(Boolean) as string[]

    if (expiredEndpoints.length > 0) {
      await supabase
        .from('push_subscriptions')
        .delete()
        .eq('user_id', userId)
        .in('endpoint', expiredEndpoints)
    }
  }

  return NextResponse.json({
    sent: results.length - failedIndexes.length,
    failed: failedIndexes.length,
  })
}
