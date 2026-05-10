import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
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

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    ensureVapid()
  } catch {
    return NextResponse.json({ error: 'Push not configured' }, { status: 503 })
  }

  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { userId, title, body, url } = await request.json()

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

  const payload = JSON.stringify({ title, body: body || '', url: url || '/projects' })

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

  const failed = results.filter((r) => r.status === 'rejected')

  if (failed.length > 0) {
    const expiredEndpoints = failed
      .map((r, i) => {
        const err = (r as PromiseRejectedResult).reason
        if (err?.statusCode === 410 || err?.statusCode === 404) {
          return subscriptions[i].endpoint
        }
        return null
      })
      .filter(Boolean)

    if (expiredEndpoints.length > 0) {
      await supabase
        .from('push_subscriptions')
        .delete()
        .eq('user_id', userId)
        .in('endpoint', expiredEndpoints as string[])
    }
  }

  return NextResponse.json({ sent: results.length - failed.length, failed: failed.length })
}
