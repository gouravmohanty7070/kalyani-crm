/**
 * Verification script for Daily Logs + Inventory features
 * Run with: npx tsx scripts/verify-daily-ops.ts
 * 
 * Prerequisites:
 * - .env.local has valid Supabase keys
 * - At least one user exists with a project and blocks
 * - supabase db push has been run with latest migrations
 */

import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'
import { resolve } from 'path'

config({ path: resolve(process.cwd(), '.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing env vars. Make sure .env.local exists.')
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
  console.log('\n🔍 Starting Daily Ops Verification...\n')

  // --- Setup: get a user and project ---
  const { data: profiles } = await supabase.from('profiles').select('*').limit(1)
  if (!profiles?.length) { console.error('❌ No profiles found. Sign up first.'); process.exit(1) }
  const userId = profiles[0].id
  console.log(`Using user: ${(profiles[0] as any).full_name} (${userId})\n`)

  const { data: projects } = await supabase
    .from('project_members')
    .select('project_id')
    .eq('user_id', userId)
    .limit(1)
  if (!projects?.length) { console.error('❌ No projects found for user.'); process.exit(1) }
  const projectId = (projects[0] as any).project_id
  console.log(`Using project: ${projectId}\n`)

  // Get a block for work entries
  const { data: blocks } = await supabase.from('blocks').select('id').eq('project_id', projectId).limit(1)
  const blockId = (blocks as any)?.[0]?.id

  // ========== DAILY LOG TESTS ==========
  console.log('📋 Daily Log Tests')
  console.log('─'.repeat(40))

  const today = new Date().toISOString().split('T')[0]

  // Clean up any existing test log for today
  await supabase.from('daily_logs').delete().eq('project_id', projectId).eq('log_date', today).eq('submitted_by', userId)

  // Test 1: Create daily log
  const { data: log, error: logError } = await supabase
    .from('daily_logs')
    .insert({
      project_id: projectId,
      log_date: today,
      weather: 'Sunny',
      summary: 'Test daily log from verification script',
      submitted_by: userId,
      status: 'submitted'
    } as any)
    .select()
    .single()

  assert(!logError && !!log, `Create daily log: ${logError?.message || 'OK'}`)

  if (log) {
    const logId = (log as any).id

    // Test 2: Add attendance records
    const { error: attError } = await supabase
      .from('attendance_records')
      .insert([
        { daily_log_id: logId, worker_type: 'concrete', count: 5, notes: 'Full team' },
        { daily_log_id: logId, worker_type: 'shuttering', count: 3 },
        { daily_log_id: logId, worker_type: 'steel_bending', count: 4 },
      ] as any)
    assert(!attError, `Add attendance records: ${attError?.message || 'OK'}`)

    // Test 3: Add work entries
    const { error: workError } = await supabase
      .from('daily_work_entries')
      .insert({
        daily_log_id: logId,
        block_id: blockId || null,
        description: 'Foundation excavation work completed for Block A',
        photo_paths: []
      } as any)
    assert(!workError, `Add work entry: ${workError?.message || 'OK'}`)

    // Test 4: Fetch log with nested data
    const { data: fullLog, error: fetchError } = await supabase
      .from('daily_logs')
      .select('*, attendance_records(*), daily_work_entries(*)')
      .eq('id', logId)
      .single() as any
    assert(!fetchError && fullLog?.attendance_records?.length === 3, `Fetch log with relations: ${fetchError?.message || `${fullLog?.attendance_records?.length} attendance records`}`)
    assert(fullLog?.daily_work_entries?.length === 1, `Work entries count: ${fullLog?.daily_work_entries?.length}`)

    // Test 5: Update log status (verify)
    const { error: verifyError } = await supabase
      .from('daily_logs')
      .update({ status: 'verified', verified_by: userId } as any)
      .eq('id', logId)
    assert(!verifyError, `Verify log: ${verifyError?.message || 'OK'}`)

    // Test 6: Update log status (approve)
    const { error: approveError } = await supabase
      .from('daily_logs')
      .update({ status: 'approved', approved_by: userId } as any)
      .eq('id', logId)
    assert(!approveError, `Approve log: ${approveError?.message || 'OK'}`)

    // Cleanup
    await supabase.from('daily_logs').delete().eq('id', logId)
    console.log('  🧹 Cleaned up test log\n')
  }

  // ========== MATERIALS TESTS ==========
  console.log('📦 Materials & Inventory Tests')
  console.log('─'.repeat(40))

  // Test 7: Check materials master list exists
  const { data: materials, error: matError } = await supabase
    .from('materials')
    .select('*')
  assert(!matError && (materials?.length || 0) > 0, `Materials master list: ${matError?.message || `${materials?.length} materials found`}`)

  if (materials?.length) {
    const testMaterial = materials[0] as any

    // Test 8: Create project inventory entry
    // Clean up first
    await supabase.from('project_inventory').delete().eq('project_id', projectId).eq('material_id', testMaterial.id)

    const { data: inventory, error: invError } = await supabase
      .from('project_inventory')
      .insert({
        project_id: projectId,
        material_id: testMaterial.id,
        available_qty: 100,
        used_qty: 0
      } as any)
      .select()
      .single()
    assert(!invError && !!inventory, `Create inventory entry: ${invError?.message || 'OK'}`)

    if (inventory) {
      const invId = (inventory as any).id

      // Test 9: Log a "received" transaction
      const { error: rcvError } = await supabase
        .from('material_transactions')
        .insert({
          project_inventory_id: invId,
          type: 'received',
          quantity: 50,
          notes: 'Test delivery',
          logged_by: userId
        } as any)
      assert(!rcvError, `Log received transaction: ${rcvError?.message || 'OK'}`)

      // Test 10: Log an "issued" transaction
      const { error: issError } = await supabase
        .from('material_transactions')
        .insert({
          project_inventory_id: invId,
          type: 'issued',
          quantity: 20,
          block_id: blockId || null,
          notes: 'Issued to Block A',
          logged_by: userId
        } as any)
      assert(!issError, `Log issued transaction: ${issError?.message || 'OK'}`)

      // Test 11: Fetch transactions
      const { data: txns, error: txnError } = await supabase
        .from('material_transactions')
        .select('*')
        .eq('project_inventory_id', invId)
      assert(!txnError && (txns?.length || 0) === 2, `Fetch transactions: ${txnError?.message || `${txns?.length} found`}`)

      // Test 12: Create purchase request
      const { data: pr, error: prError } = await supabase
        .from('purchase_requests')
        .insert({
          project_id: projectId,
          material_id: testMaterial.id,
          quantity: 200,
          urgency: 'medium',
          status: 'pending',
          requested_by: userId,
          notes: 'Running low on site'
        } as any)
        .select()
        .single()
      assert(!prError && !!pr, `Create purchase request: ${prError?.message || 'OK'}`)

      // Test 13: Approve purchase request
      if (pr) {
        const prId = (pr as any).id
        const { error: apprError } = await supabase
          .from('purchase_requests')
          .update({ status: 'approved', approved_by: userId } as any)
          .eq('id', prId)
        assert(!apprError, `Approve purchase request: ${apprError?.message || 'OK'}`)

        // Cleanup
        await supabase.from('purchase_requests').delete().eq('id', prId)
      }

      // Cleanup
      await supabase.from('material_transactions').delete().eq('project_inventory_id', invId)
      await supabase.from('project_inventory').delete().eq('id', invId)
      console.log('  🧹 Cleaned up test inventory data\n')
    }
  }

  // ========== BUILD CHECK ==========
  console.log('🔨 Build Verification')
  console.log('─'.repeat(40))
  console.log('  Run these manually:')
  console.log('  npm run lint')
  console.log('  npm run type-check')
  console.log('  npm run build\n')

  // ========== SUMMARY ==========
  console.log('═'.repeat(40))
  console.log(`\n📊 Results: ${passCount} passed, ${failCount} failed out of ${passCount + failCount} tests\n`)

  if (failCount > 0) {
    console.error('⚠️  Some tests failed. Check the errors above.')
    process.exit(1)
  } else {
    console.log('🎉 All tests passed! Ready to commit.\n')
  }
}

verify()
