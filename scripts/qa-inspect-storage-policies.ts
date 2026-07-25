/**
 * Prints the live RLS policies on storage.objects, so upload failures can be
 * diagnosed against what is actually deployed.
 *
 *   npx tsx scripts/qa-inspect-storage-policies.ts
 */
import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'

config({ path: '.env.local' })

if (typeof globalThis.WebSocket === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(globalThis as any).WebSocket = class {}
}

interface PolicyRow {
  policyname: string
  cmd: string
  roles: string
  qual: string
  with_check: string
}

async function main() {
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  )

  const { data, error } = await admin.rpc('qa_storage_policies')
  if (error) {
    console.error(error)
    process.exit(1)
  }

  for (const p of (data ?? []) as PolicyRow[]) {
    console.log(`\n[${p.cmd}] ${p.policyname}   roles=${p.roles}`)
    if (p.qual) console.log(`   USING: ${p.qual}`)
    if (p.with_check) console.log(`   CHECK: ${p.with_check}`)
  }
}

main()
