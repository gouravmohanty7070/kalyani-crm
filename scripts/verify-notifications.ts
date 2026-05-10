import { config } from 'dotenv'
config({ path: '.env.local' })
import { createClient } from '@supabase/supabase-js'

// Polyfill WebSocket for Node <22
// eslint-disable-next-line @typescript-eslint/no-var-requires
;(globalThis as Record<string, unknown>).WebSocket ??= class FakeWS {
  close() {}
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

async function main() {
  console.log('=== Notifications Verification ===\n')

  // 1. Check tables exist
  console.log('1. Checking tables...')
  const { data: notifCols, error: e1 } = await supabase
    .from('notifications')
    .select('id')
    .limit(0)
  if (e1) {
    console.error('   ✗ notifications table:', e1.message)
    process.exit(1)
  }
  console.log('   ✓ notifications table exists')

  const { error: e2 } = await supabase
    .from('push_subscriptions')
    .select('id')
    .limit(0)
  if (e2) {
    console.error('   ✗ push_subscriptions table:', e2.message)
    process.exit(1)
  }
  console.log('   ✓ push_subscriptions table exists')

  // 2. Get a user to test with
  console.log('\n2. Finding test user...')
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name')
    .limit(1)
    .single()

  if (!profiles) {
    console.log('   ⚠ No profiles found — skipping insert/read test')
    console.log('\n=== Done (partial — no users to test with) ===')
    return
  }
  console.log(`   ✓ Using: ${profiles.full_name} (${profiles.id})`)

  // 3. Insert test notification
  console.log('\n3. Inserting test notification...')
  const { data: inserted, error: e3 } = await supabase
    .from('notifications')
    .insert({
      recipient_id: profiles.id,
      type: 'task_completed',
      category: 'progress',
      title: 'Test Notification',
      body: 'This is a verification test notification.',
      metadata: { test: true },
    })
    .select()
    .single()

  if (e3) {
    console.error('   ✗ Insert failed:', e3.message)
    process.exit(1)
  }
  console.log(`   ✓ Inserted notification: ${inserted.id}`)

  // 4. Fetch notifications
  console.log('\n4. Fetching notifications for user...')
  const { data: fetched, error: e4 } = await supabase
    .from('notifications')
    .select('*')
    .eq('recipient_id', profiles.id)
    .order('created_at', { ascending: false })
    .limit(5)

  if (e4) {
    console.error('   ✗ Fetch failed:', e4.message)
  } else {
    console.log(`   ✓ Fetched ${fetched.length} notification(s)`)
  }

  // 5. Mark as read
  console.log('\n5. Marking notification as read...')
  const { error: e5 } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', inserted.id)

  if (e5) {
    console.error('   ✗ Update failed:', e5.message)
  } else {
    const { data: updated } = await supabase
      .from('notifications')
      .select('is_read')
      .eq('id', inserted.id)
      .single()
    console.log(`   ✓ is_read = ${updated?.is_read}`)
  }

  // 6. Test push_subscriptions CRUD
  console.log('\n6. Testing push_subscriptions CRUD...')
  const { data: sub, error: e6 } = await supabase
    .from('push_subscriptions')
    .insert({
      user_id: profiles.id,
      endpoint: 'https://test.example.com/push/1234',
      p256dh: 'test-p256dh-key',
      auth: 'test-auth-key',
    })
    .select()
    .single()

  if (e6) {
    console.error('   ✗ Insert subscription:', e6.message)
  } else {
    console.log(`   ✓ Inserted subscription: ${sub.id}`)

    const { error: e7 } = await supabase
      .from('push_subscriptions')
      .delete()
      .eq('id', sub.id)

    if (e7) {
      console.error('   ✗ Delete subscription:', e7.message)
    } else {
      console.log('   ✓ Deleted subscription')
    }
  }

  // 7. Cleanup
  console.log('\n7. Cleaning up test notification...')
  const { error: e8 } = await supabase
    .from('notifications')
    .delete()
    .eq('id', inserted.id)

  if (e8) {
    console.error('   ✗ Cleanup failed:', e8.message)
  } else {
    console.log('   ✓ Cleaned up')
  }

  console.log('\n=== Verification Complete ===')
}

main().catch(console.error)
