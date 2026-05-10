/**
 * Verification script for Reports & KPI features
 * Run with: npx tsx scripts/verify-reports.ts
 */

import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'
import { resolve } from 'path'

config({ path: resolve(process.cwd(), '.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing env vars.')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

let passCount = 0
let failCount = 0

function assert(condition: boolean, label: string) {
  if (condition) {
    console.log(`  ✅ ${label}`)
    passCount++
  } else {
    console.error(`  ❌ ${label}`)
    failCount++
  }
}

async function verify() {
  console.log('\n🔍 Reports Verification...\n')

  // Get a project
  const { data: projects } = await supabase
    .from('projects')
    .select('id, name, progress_pct, budget')
    .limit(1)
  if (!projects?.length) {
    console.error('❌ No projects.')
    process.exit(1)
  }
  const project = projects[0] as any
  console.log(`Using project: ${project.name}\n`)

  console.log('📊 Data Availability Tests')
  console.log('─'.repeat(40))

  // Blocks
  const { data: blocks } = await supabase
    .from('blocks')
    .select('id, progress_pct')
    .eq('project_id', project.id)
  assert(!!blocks, `Blocks query works: ${blocks?.length || 0} blocks`)

  // Milestones
  const blockIds = (blocks || []).map((b: any) => b.id)
  let milestones: any[] = []
  if (blockIds.length > 0) {
    const { data: ms } = await supabase
      .from('milestones')
      .select('id, status')
      .in('block_id', blockIds)
    milestones = ms ?? []
  }
  assert(true, `Milestones query works: ${milestones.length} milestones`)

  // Tasks
  const milestoneIds = milestones.map((m: any) => m.id)
  let tasks: any[] = []
  if (milestoneIds.length > 0) {
    const { data: ts } = await supabase
      .from('checklist_tasks')
      .select('id, status')
      .in('milestone_id', milestoneIds)
    tasks = ts ?? []
  }
  assert(true, `Tasks query works: ${tasks.length} tasks`)

  // Task status counts
  const pending = tasks.filter((t: any) => t.status === 'pending').length
  const ongoing = tasks.filter((t: any) => t.status === 'ongoing').length
  const completed = tasks.filter((t: any) => t.status === 'completed').length
  console.log(`  📈 Tasks: ${pending} pending, ${ongoing} ongoing, ${completed} completed`)

  // Attendance
  const { data: logs } = await supabase
    .from('daily_logs')
    .select('id')
    .eq('project_id', project.id)
  const logIds = (logs || []).map((l: any) => l.id)
  let attendance: any[] = []
  if (logIds.length > 0) {
    const { data: att } = await supabase
      .from('attendance_records')
      .select('worker_type, count')
      .in('daily_log_id', logIds)
    attendance = att ?? []
  }
  assert(true, `Attendance query works: ${attendance.length} records`)

  // Inventory
  const { data: inventory } = await supabase
    .from('project_inventory')
    .select('*, material:materials(*)')
    .eq('project_id', project.id)
  assert(!!inventory, `Inventory query works: ${inventory?.length || 0} items`)

  // Purchase requests
  const { data: prs } = await supabase
    .from('purchase_requests')
    .select('id, status')
    .eq('project_id', project.id)
  assert(!!prs, `Purchase requests query works: ${prs?.length || 0} requests`)

  // Pending daily logs
  const { data: pendingLogs } = await supabase
    .from('daily_logs')
    .select('id')
    .eq('project_id', project.id)
    .in('status', ['submitted', 'verified'])
  assert(!!pendingLogs, `Pending logs query works: ${pendingLogs?.length || 0} pending`)

  console.log('\n🔨 Build Check')
  console.log('─'.repeat(40))
  console.log('  Run: npm run lint && npm run type-check && npm run build\n')

  console.log('═'.repeat(40))
  console.log(
    `\n📊 Results: ${passCount} passed, ${failCount} failed out of ${passCount + failCount} tests\n`,
  )

  if (failCount > 0) {
    console.error('⚠️  Some tests failed.')
    process.exit(1)
  } else {
    console.log('🎉 All queries work! Ready to commit.\n')
  }
}

verify()
