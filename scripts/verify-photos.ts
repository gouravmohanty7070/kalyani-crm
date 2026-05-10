/**
 * Verification script for Photo Uploads feature
 * Run with: npx tsx scripts/verify-photos.ts
 *
 * Prerequisites:
 * - .env.local has valid Supabase keys (including SUPABASE_SERVICE_ROLE_KEY)
 * - supabase db push has been run with 00009_task_photos.sql
 * - At least one user exists with a project containing blocks/milestones/tasks
 */

import { createClient } from '@supabase/supabase-js'
import { config } from 'dotenv'
import { resolve } from 'path'

config({ path: resolve(process.cwd(), '.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing env vars. Make sure .env.local has NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

let testPhotoPath: string | null = null
let testPhotoRowId: string | null = null

async function run() {
  console.log('\n🔍 Photo Uploads Verification\n')

  // 1. Check storage bucket
  console.log('1️⃣  Checking storage bucket...')
  const { data: buckets, error: bucketsErr } = await supabase.storage.listBuckets()
  if (bucketsErr) throw new Error(`Failed to list buckets: ${bucketsErr.message}`)
  const taskBucket = buckets.find((b) => b.id === 'task-photos')
  if (!taskBucket) throw new Error('task-photos bucket not found. Run supabase db push.')
  console.log('   ✅ task-photos bucket exists (public:', taskBucket.public, ')')

  const logBucket = buckets.find((b) => b.id === 'daily-log-photos')
  if (!logBucket) throw new Error('daily-log-photos bucket not found.')
  console.log('   ✅ daily-log-photos bucket exists')

  // 2. Check task_photos table
  console.log('\n2️⃣  Checking task_photos table...')
  const { error: tableErr } = await supabase.from('task_photos').select('id').limit(1)
  if (tableErr) throw new Error(`task_photos table error: ${tableErr.message}`)
  console.log('   ✅ task_photos table accessible')

  // 3. Find a test task
  console.log('\n3️⃣  Finding a test task...')
  const { data: tasks, error: taskErr } = await supabase
    .from('checklist_tasks')
    .select('id, title, milestone_id')
    .limit(1)
  if (taskErr) throw new Error(`Failed to fetch tasks: ${taskErr.message}`)
  if (!tasks || tasks.length === 0) {
    console.log('   ⚠️  No tasks found. Skipping upload test (create a project with blocks first).')
    return
  }
  const testTask = tasks[0]
  console.log(`   ✅ Using task: "${testTask.title}" (${testTask.id})`)

  // Find a user to attribute the upload to
  const { data: profiles } = await supabase.from('profiles').select('id').limit(1)
  const testUserId = profiles?.[0]?.id
  if (!testUserId) {
    console.log('   ⚠️  No users found. Skipping upload test.')
    return
  }

  // 4. Upload a test image (1x1 white PNG)
  console.log('\n4️⃣  Uploading test image...')
  const pngBytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00,
    0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
    0x00, 0x00, 0x02, 0x00, 0x01, 0xe2, 0x21, 0xbc, 0x33, 0x00, 0x00, 0x00,
    0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ])
  const testFile = new Blob([pngBytes], { type: 'image/png' })
  const filePath = `${testUserId}/${testTask.id}/test_verify_${Date.now()}.png`

  const { data: uploadData, error: uploadErr } = await supabase.storage
    .from('task-photos')
    .upload(filePath, testFile, { cacheControl: '3600', upsert: false })

  if (uploadErr) throw new Error(`Upload failed: ${uploadErr.message}`)
  testPhotoPath = uploadData.path
  console.log(`   ✅ Uploaded to: ${testPhotoPath}`)

  // 5. Get public URL
  console.log('\n5️⃣  Getting public URL...')
  const { data: urlData } = supabase.storage.from('task-photos').getPublicUrl(testPhotoPath)
  console.log(`   ✅ Public URL: ${urlData.publicUrl.substring(0, 80)}...`)

  // 6. Insert task_photos row
  console.log('\n6️⃣  Inserting task_photos row...')
  const { data: photoRow, error: insertErr } = await supabase
    .from('task_photos')
    .insert({
      task_id: testTask.id,
      storage_path: testPhotoPath,
      caption: 'Verification test photo',
      uploaded_by: testUserId,
    })
    .select()
    .single()

  if (insertErr) throw new Error(`Insert failed: ${insertErr.message}`)
  testPhotoRowId = photoRow.id
  console.log(`   ✅ Inserted row: ${testPhotoRowId}`)

  // 7. Fetch task_photos
  console.log('\n7️⃣  Fetching task photos...')
  const { data: fetched, error: fetchErr } = await supabase
    .from('task_photos')
    .select('*')
    .eq('task_id', testTask.id)

  if (fetchErr) throw new Error(`Fetch failed: ${fetchErr.message}`)
  console.log(`   ✅ Found ${fetched.length} photo(s) for task`)

  // 8. Cleanup
  console.log('\n8️⃣  Cleaning up test data...')
  if (testPhotoRowId) {
    const { error: delRowErr } = await supabase
      .from('task_photos')
      .delete()
      .eq('id', testPhotoRowId)
    if (delRowErr) console.warn(`   ⚠️  Row cleanup: ${delRowErr.message}`)
    else console.log('   ✅ Deleted task_photos row')
  }

  if (testPhotoPath) {
    const { error: delFileErr } = await supabase.storage
      .from('task-photos')
      .remove([testPhotoPath])
    if (delFileErr) console.warn(`   ⚠️  File cleanup: ${delFileErr.message}`)
    else console.log('   ✅ Deleted storage file')
  }

  console.log('\n🎉 All photo upload checks passed!\n')
}

run().catch((err) => {
  console.error('\n❌ Verification failed:', err.message)

  // Attempt cleanup on failure
  ;(async () => {
    if (testPhotoRowId) {
      await supabase.from('task_photos').delete().eq('id', testPhotoRowId)
    }
    if (testPhotoPath) {
      await supabase.storage.from('task-photos').remove([testPhotoPath])
    }
  })()

  process.exit(1)
})
