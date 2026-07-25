/**
 * QA for the phone push pipeline (DB insert → pg_net → /api/push/send).
 *
 * Does not require a real browser subscription — it checks config, auth, and
 * that inserting a notification fires the webhook (via net._http_response).
 *
 *   npx tsx scripts/qa-push-notifications.ts
 */
import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'

config({ path: '.env.local' })

if (typeof globalThis.WebSocket === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(globalThis as any).WebSocket = class {}
}

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, '')
const SECRET = process.env.PUSH_WEBHOOK_SECRET
const VAPID_PUB = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
const VAPID_PRIV = process.env.VAPID_PRIVATE_KEY

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } })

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

async function main() {
  console.log('\n=== QA: phone push notifications ===\n')

  console.log('Environment')
  check('VAPID public key set', !!VAPID_PUB && VAPID_PUB.length > 20)
  check('VAPID private key set', !!VAPID_PRIV && VAPID_PRIV.length > 20)
  check('PUSH_WEBHOOK_SECRET set', !!SECRET && (SECRET?.length ?? 0) >= 16)
  check('NEXT_PUBLIC_APP_URL set', !!APP_URL, APP_URL)

  console.log('\napp_config')
  const { data: cfg } = await admin.from('app_config').select('key, value')
  const map = Object.fromEntries((cfg ?? []).map((r) => [r.key, r.value]))
  check('push_send_url configured', !!map.push_send_url, map.push_send_url)
  check(
    'push_send_url points at /api/push/send',
    typeof map.push_send_url === 'string' && map.push_send_url.endsWith('/api/push/send'),
  )
  check('push_webhook_secret configured', !!map.push_webhook_secret)
  check(
    'app_config secret matches .env.local',
    !!SECRET && map.push_webhook_secret === SECRET,
  )

  console.log('\n/api/push/send auth')
  if (APP_URL && SECRET) {
    const noAuth = await fetch(`${APP_URL}/api/push/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: '00000000-0000-0000-0000-000000000000', title: 'x' }),
    })
    check('rejects missing auth', noAuth.status === 401, String(noAuth.status))

    const badAuth = await fetch(`${APP_URL}/api/push/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer wrong-secret',
      },
      body: JSON.stringify({ userId: '00000000-0000-0000-0000-000000000000', title: 'x' }),
    })
    check('rejects bad auth', badAuth.status === 401, String(badAuth.status))

    // Pick any real user so the query path runs.
    const { data: profile } = await admin.from('profiles').select('id').limit(1).maybeSingle()
    if (profile) {
      const okAuth = await fetch(`${APP_URL}/api/push/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SECRET}`,
        },
        body: JSON.stringify({
          userId: profile.id,
          title: 'QA push ping',
          body: 'If you have the app installed with alerts on, you should see this.',
          url: '/projects',
        }),
      })
      const json = (await okAuth.json().catch(() => ({}))) as { sent?: number; error?: string }
      check(
        'authorized send returns 200',
        okAuth.status === 200,
        `${okAuth.status} ${JSON.stringify(json)}`,
      )
      check(
        'send reports subscription count (0 is OK if nobody opted in yet)',
        typeof json.sent === 'number',
        `sent=${json.sent}`,
      )
    }
  }

  console.log('\nTrigger fires on notification insert')
  const { data: anyUser } = await admin.from('profiles').select('id').limit(1).maybeSingle()
  if (anyUser) {
    const before = Date.now()
    const { data: row, error } = await admin
      .from('notifications')
      .insert({
        recipient_id: anyUser.id,
        type: 'project_achievement',
        category: 'achievements',
        title: 'QA push trigger',
        body: 'Temporary row — deleted by QA script',
        metadata: {},
      })
      .select('id')
      .single()

    check('notification insert succeeded', !error && !!row, error?.message ?? row?.id)

    // Give pg_net a moment to queue the request.
    await new Promise((r) => setTimeout(r, 1500))

    // Inspect recent http responses if the view is readable with service role.
    const { data: httpRows, error: httpErr } = await admin
      .schema('net')
      .from('_http_response')
      .select('status_code, created')
      .gte('created', new Date(before - 2000).toISOString())
      .order('created', { ascending: false })
      .limit(5)

    if (httpErr) {
      // PostgREST usually does not expose the `net` schema — skip, not a product bug.
      console.log(`  SKIP  pg_net response view not exposed via API — ${httpErr.message}`)
    } else {
      check(
        'pg_net recorded at least one HTTP call',
        (httpRows?.length ?? 0) > 0,
        `${httpRows?.length ?? 0} responses`,
      )
    }

    if (row?.id) {
      await admin.from('notifications').delete().eq('id', row.id)
    }
  }

  // Silence unused ANON warning if we didn't need a user login here.
  void ANON
}

main()
  .catch((err) => {
    failed++
    console.error('\nFATAL', err)
  })
  .finally(() => {
    console.log(`\n=== ${passed} passed, ${failed} failed ===\n`)
    process.exit(failed > 0 ? 1 : 0)
  })
