import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * GET /api/profile
 *
 * Returns the authenticated user + their profile row.
 * Using the server-side Supabase client guarantees the HttpOnly session cookie
 * is always readable, solving the createBrowserClient ↔ createServerClient
 * cookie-sharing issue in @supabase/ssr.
 */
export async function GET() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ user: null, profile: null }, { status: 200 })
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  // PGRST116 = no profile row yet (trigger missed) — create it
  if (error?.code === 'PGRST116') {
    const fallbackName =
      (user.user_metadata?.full_name as string | undefined) ??
      user.email?.split('@')[0] ??
      'User'

    const { data: created } = await (supabase as any)
      .from('profiles')
      .upsert({ id: user.id, full_name: fallbackName, role: 'supervisor' })
      .select()
      .single()

    return NextResponse.json({ user, profile: created ?? null })
  }

  return NextResponse.json({ user, profile: profile ?? null })
}
