/**
 * Writes the push webhook URL + secret into Supabase app_config so the
 * notifications INSERT trigger can call /api/push/send.
 *
 *   npx tsx scripts/setup-push-webhook.ts
 *
 * Reads PUSH_WEBHOOK_SECRET and NEXT_PUBLIC_APP_URL from .env.local.
 * Generates a secret into .env.local if one is missing.
 */
import { config } from 'dotenv'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { resolve } from 'path'
import { randomBytes } from 'crypto'
import { createClient } from '@supabase/supabase-js'

config({ path: '.env.local' })

if (typeof globalThis.WebSocket === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(globalThis as any).WebSocket = class {}
}

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!
// Prefer an explicit override so local .env APP_URL (localhost) does not get
// written into the production webhook target.
const APP_URL = (
  process.env.PUSH_SEND_BASE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  'https://kalyani-crm.vercel.app'
).replace(/\/$/, '')

if (!URL || !SERVICE) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

function ensureSecret(): string {
  if (process.env.PUSH_WEBHOOK_SECRET && process.env.PUSH_WEBHOOK_SECRET.length >= 16) {
    return process.env.PUSH_WEBHOOK_SECRET
  }

  const generated = randomBytes(32).toString('base64')
  const envPath = resolve(process.cwd(), '.env.local')
  const line = `PUSH_WEBHOOK_SECRET=${generated}`

  if (existsSync(envPath)) {
    const current = readFileSync(envPath, 'utf8')
    if (/^PUSH_WEBHOOK_SECRET=/m.test(current)) {
      writeFileSync(envPath, current.replace(/^PUSH_WEBHOOK_SECRET=.*$/m, line))
    } else {
      writeFileSync(envPath, current.trimEnd() + `\n${line}\n`)
    }
  } else {
    writeFileSync(envPath, `${line}\n`)
  }

  console.log('Generated PUSH_WEBHOOK_SECRET and wrote it to .env.local')
  return generated
}

async function main() {
  const secret = ensureSecret()
  const pushUrl = `${APP_URL}/api/push/send`
  const admin = createClient(URL, SERVICE, { auth: { persistSession: false } })

  const rows = [
    { key: 'push_send_url', value: pushUrl },
    { key: 'push_webhook_secret', value: secret },
  ]

  for (const row of rows) {
    const { error } = await admin.from('app_config').upsert(
      { key: row.key, value: row.value, updated_at: new Date().toISOString() },
      { onConflict: 'key' },
    )
    if (error) throw new Error(`upsert ${row.key}: ${error.message}`)
    console.log(`  ✓ app_config.${row.key} = ${row.key === 'push_webhook_secret' ? '(secret)' : row.value}`)
  }

  console.log('\nNext: add PUSH_WEBHOOK_SECRET to Vercel (Production + Preview), then redeploy.')
  console.log(`  vercel env add PUSH_WEBHOOK_SECRET production`)
  console.log(`\nSecret (copy once):\n${secret}\n`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
