import { type NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  // Server-side signOut writes Set-Cookie headers that properly clear
  // the SSR session cookie — client-side signOut cannot do this reliably.
  await supabase.auth.signOut()
  const loginUrl = new URL('/login', request.url)
  return NextResponse.redirect(loginUrl)
}
