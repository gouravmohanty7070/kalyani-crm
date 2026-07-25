/**
 * Captures row counts for every table we care about so a migration can be
 * proven non-destructive by diffing the snapshot before and after.
 *
 *   npx tsx scripts/snapshot-db.ts before
 *   npx tsx scripts/snapshot-db.ts after
 */
import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'
import { writeFileSync, existsSync, readFileSync, mkdirSync } from 'fs'

config({ path: '.env.local' })

// Supabase JS refuses to initialise on Node < 22 without a WebSocket global.
if (typeof globalThis.WebSocket === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(globalThis as any).WebSocket = class {}
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !key) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { persistSession: false } })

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
  'notifications',
  'push_subscriptions',
]

async function main() {
  const label = process.argv[2] ?? 'snapshot'
  const counts: Record<string, number | string> = {}

  for (const table of TABLES) {
    const { count, error } = await supabase
      .from(table)
      .select('*', { count: 'exact', head: true })
    counts[table] = error ? `ERROR: ${error.message}` : (count ?? 0)
  }

  mkdirSync('.snapshots', { recursive: true })
  const file = `.snapshots/${label}.json`
  writeFileSync(file, JSON.stringify(counts, null, 2))

  console.log(`\nSnapshot "${label}":`)
  for (const [table, count] of Object.entries(counts)) {
    console.log(`  ${table.padEnd(24)} ${count}`)
  }

  if (label === 'after' && existsSync('.snapshots/before.json')) {
    const before = JSON.parse(readFileSync('.snapshots/before.json', 'utf8'))
    let drift = false
    console.log('\nDiff vs before:')
    for (const table of TABLES) {
      if (before[table] !== counts[table]) {
        drift = true
        console.log(`  CHANGED  ${table}: ${before[table]} -> ${counts[table]}`)
      }
    }
    if (!drift) console.log('  No row-count changes. Data intact.')
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
