/**
 * Read-only window into the production database, for whenever you need the data
 * outside the app: a quick look, a spreadsheet, or a backup before a change.
 *
 *   npx tsx scripts/db-report.ts                     # overview + row counts
 *   npx tsx scripts/db-report.ts projects            # list one table
 *   npx tsx scripts/db-report.ts daily_logs --csv    # CSV to stdout
 *   npx tsx scripts/db-report.ts --export ./exports  # every table to JSON + CSV
 *
 * Uses the service-role key, so it bypasses RLS and sees everything. Never
 * writes to the database.
 */
import { config } from 'dotenv'
import { mkdirSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { createClient } from '@supabase/supabase-js'

config({ path: '.env.local' })

if (typeof globalThis.WebSocket === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(globalThis as any).WebSocket = class {}
}

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!URL || !SERVICE) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } })

export const TABLES = [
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
] as const

const PAGE = 1000

async function fetchAll(table: string): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from(table)
      .select('*')
      .range(from, from + PAGE - 1)
    if (error) throw new Error(`${table}: ${error.message}`)
    if (!data || data.length === 0) break
    rows.push(...(data as Record<string, unknown>[]))
    if (data.length < PAGE) break
  }
  return rows
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return ''
  const headers = Object.keys(rows[0])
  const escape = (v: unknown) => {
    if (v === null || v === undefined) return ''
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join(
    '\n',
  )
}

async function overview() {
  console.log('\n=== Row counts ===\n')
  for (const table of TABLES) {
    const { count, error } = await admin.from(table).select('*', { count: 'exact', head: true })
    console.log(`  ${table.padEnd(24)} ${error ? `ERROR ${error.message}` : count}`)
  }

  console.log('\n=== Projects ===\n')
  const { data: projects } = await admin
    .from('projects')
    .select(
      'id, name, status, progress_pct, created_at, blocks(id), project_members(id), daily_logs(id), purchase_requests(id)',
    )
    .order('created_at')

  for (const p of (projects ?? []) as unknown as Record<string, never>[]) {
    const row = p as unknown as {
      name: string
      status: string
      progress_pct: number
      created_at: string
      blocks: unknown[]
      project_members: unknown[]
      daily_logs: unknown[]
      purchase_requests: unknown[]
    }
    console.log(
      `  ${row.created_at.slice(0, 10)}  ${row.status.padEnd(11)}` +
        `${String(Math.round(row.progress_pct)).padStart(3)}%  ` +
        `${row.name.padEnd(28).slice(0, 28)}  ` +
        `blocks:${row.blocks.length} members:${row.project_members.length} ` +
        `logs:${row.daily_logs.length} requests:${row.purchase_requests.length}`,
    )
  }
  console.log(`\n  ${projects?.length ?? 0} projects total\n`)
}

async function showTable(table: string, csv: boolean) {
  const rows = await fetchAll(table)
  if (csv) {
    console.log(toCsv(rows))
    return
  }
  console.log(JSON.stringify(rows, null, 2))
  console.error(`\n${rows.length} rows in ${table}`)
}

async function exportAll(dir: string) {
  const target = resolve(process.cwd(), dir)
  mkdirSync(target, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const bundle: Record<string, Record<string, unknown>[]> = {}

  for (const table of TABLES) {
    const rows = await fetchAll(table)
    bundle[table] = rows
    writeFileSync(resolve(target, `${table}.csv`), toCsv(rows))
    console.log(`  ${table.padEnd(24)} ${String(rows.length).padStart(5)} rows`)
  }

  const jsonPath = resolve(target, `kalyani-export-${stamp}.json`)
  writeFileSync(jsonPath, JSON.stringify(bundle, null, 2))
  console.log(`\nWrote ${jsonPath}`)
  console.log(`CSV files in ${target}`)
}

async function main() {
  const args = process.argv.slice(2)
  const exportIdx = args.indexOf('--export')

  if (exportIdx !== -1) {
    await exportAll(args[exportIdx + 1] ?? './exports')
    return
  }

  const table = args.find((a) => !a.startsWith('--'))
  if (table) {
    if (!TABLES.includes(table as (typeof TABLES)[number])) {
      console.error(`Unknown table "${table}".\nKnown tables:\n  ${TABLES.join('\n  ')}`)
      process.exit(1)
    }
    await showTable(table, args.includes('--csv'))
    return
  }

  await overview()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
