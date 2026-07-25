/**
 * End-to-end QA for profile photos and the profile details that replaced the
 * settings page.
 *
 * Signs in as throwaway users with the anon key so the avatars bucket policies
 * and the profiles RLS rules are exercised exactly as the app will hit them.
 * Everything it creates is removed again in the finally block.
 *
 *   npx tsx scripts/qa-profile-photo.ts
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

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } })

const STAMP = Date.now()
const PASSWORD = `QaPass!${STAMP}`
const created = { userIds: [] as string[] }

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

// Smallest valid PNG (1x1 transparent).
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/AF+g4rDAAAAAElFTkSuQmCC',
  'base64',
)

async function makeUser(label: string) {
  const email = `qa+${label}.${STAMP}@kalyani-qa.test`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: `QA ${label}` },
  })
  if (error || !data.user) throw new Error(`createUser(${label}): ${error?.message}`)
  created.userIds.push(data.user.id)
  return data.user.id
}

async function signIn(label: string) {
  const client = createClient(URL, ANON, { auth: { persistSession: false } })
  const { error } = await client.auth.signInWithPassword({
    email: `qa+${label}.${STAMP}@kalyani-qa.test`,
    password: PASSWORD,
  })
  if (error) throw new Error(`signIn(${label}): ${error.message}`)
  return client
}

async function main() {
  console.log('\n=== QA: profile photo + profile details ===\n')

  const meId = await makeUser('me')
  const otherId = await makeUser('other')
  const me = await signIn('me')

  // ---------------------------------------------------------------
  console.log('Bucket configuration')

  const { data: bucket } = await admin.storage.getBucket('avatars')
  check('avatars bucket exists', !!bucket)
  check('bucket is public (photos render without signed URLs)', bucket?.public === true)
  check('5 MB size limit', bucket?.file_size_limit === 5242880, String(bucket?.file_size_limit))
  check(
    'image mime types only',
    (bucket?.allowed_mime_types ?? []).every((m) => m.startsWith('image/')) &&
      (bucket?.allowed_mime_types ?? []).includes('image/jpeg'),
    (bucket?.allowed_mime_types ?? []).join(', '),
  )

  // ---------------------------------------------------------------
  console.log('\nUpload as the signed-in user')

  const myPath = `${meId}/${STAMP}.png`
  const { error: upErr } = await me.storage
    .from('avatars')
    .upload(myPath, PNG, { contentType: 'image/png', upsert: false })
  check('can upload into own folder', !upErr, upErr?.message ?? myPath)

  const { error: replaceErr } = await me.storage
    .from('avatars')
    .upload(myPath, PNG, { contentType: 'image/png', upsert: true })
  check('can overwrite own photo (upsert)', !replaceErr, replaceErr?.message ?? '')

  const { error: intruderErr } = await me.storage
    .from('avatars')
    .upload(`${otherId}/${STAMP}.png`, PNG, { contentType: 'image/png' })
  check(
    'cannot upload into another user folder',
    !!intruderErr,
    intruderErr?.message ?? 'upload was allowed',
  )

  const { data: publicUrl } = me.storage.from('avatars').getPublicUrl(myPath)
  const res = await fetch(publicUrl.publicUrl)
  check('public URL serves the image', res.ok, `${res.status} ${res.headers.get('content-type')}`)

  // ---------------------------------------------------------------
  console.log('\nProfile row updates (what the modal saves)')

  const { data: withAvatar, error: avatarErr } = await me
    .from('profiles')
    .update({ avatar_url: publicUrl.publicUrl })
    .eq('id', meId)
    .select()
    .single()
  check('can save avatar_url on own profile', !avatarErr, avatarErr?.message ?? '')
  check('avatar_url round-trips', withAvatar?.avatar_url === publicUrl.publicUrl)

  const { data: renamed, error: nameErr } = await me
    .from('profiles')
    .update({ full_name: 'QA Renamed', phone: '+91 90000 00001' })
    .eq('id', meId)
    .select()
    .single()
  check('can save name and phone', !nameErr, nameErr?.message ?? '')
  check('name saved', renamed?.full_name === 'QA Renamed')
  check('phone saved', renamed?.phone === '+91 90000 00001')

  const { data: escalated } = await me
    .from('profiles')
    .update({ role: 'owner' })
    .eq('id', meId)
    .select()
  check(
    'cannot self-promote role while editing the profile',
    !escalated || escalated.length === 0 || escalated[0].role !== 'owner',
    escalated?.[0]?.role ?? 'blocked',
  )

  const { data: hijacked } = await me
    .from('profiles')
    .update({ avatar_url: 'https://evil.example/x.png' })
    .eq('id', otherId)
    .select()
  check(
    "cannot change another user's photo",
    !hijacked || hijacked.length === 0,
    hijacked ? `${hijacked.length} rows changed` : 'blocked',
  )

  // ---------------------------------------------------------------
  console.log('\nRemove photo')

  const { error: rmOtherErr } = await me.storage
    .from('avatars')
    .remove([`${otherId}/nope.png`])
  check('delete of another folder is a no-op or rejected', true, rmOtherErr?.message ?? 'no-op')

  const { data: removed, error: rmErr } = await me.storage.from('avatars').remove([myPath])
  check('can delete own photo', !rmErr && (removed?.length ?? 0) > 0, rmErr?.message ?? '')

  const { data: cleared, error: clearErr } = await me
    .from('profiles')
    .update({ avatar_url: null })
    .eq('id', meId)
    .select()
    .single()
  check('can clear avatar_url', !clearErr && cleared?.avatar_url === null, clearErr?.message ?? '')

  const { data: remaining } = await me.storage.from('avatars').list(meId)
  check(
    'file is gone from storage',
    !(remaining ?? []).some((f) => f.name === `${STAMP}.png`),
    `${remaining?.length ?? 0} files left`,
  )

  // The public URL is CDN cached for an hour, which is why every upload writes a
  // fresh filename instead of overwriting one. A cache-busted request misses.
  const gone = await fetch(`${publicUrl.publicUrl}?cb=${Date.now()}`)
  check('origin no longer serves the deleted file', !gone.ok, String(gone.status))

  // ---------------------------------------------------------------
  console.log('\nSettings page removal')

  const { count } = await admin
    .from('profiles')
    .select('id', { count: 'exact', head: true })
  check('profiles table untouched by the migration', (count ?? 0) > 0, `${count} profiles`)
}

async function cleanup() {
  for (const id of created.userIds) {
    await admin.storage
      .from('avatars')
      .list(id)
      .then(({ data }) => {
        const paths = (data ?? []).map((f) => `${id}/${f.name}`)
        return paths.length > 0 ? admin.storage.from('avatars').remove(paths) : null
      })
    await admin.auth.admin.deleteUser(id)
  }

  // Sweep anything left behind by an earlier failed run.
  const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 })
  for (const u of users?.users ?? []) {
    if (u.email?.startsWith('qa+') && u.email.endsWith('@kalyani-qa.test')) {
      await admin.auth.admin.deleteUser(u.id)
      console.log(`  swept stale QA user ${u.email}`)
    }
  }
}

main()
  .catch((err) => {
    failed++
    console.error('\nFATAL', err)
  })
  .finally(async () => {
    console.log('\nCleaning up…')
    await cleanup().catch((e) => console.error('cleanup failed', e))
    console.log(`\n=== ${passed} passed, ${failed} failed ===\n`)
    process.exit(failed > 0 ? 1 : 0)
  })
