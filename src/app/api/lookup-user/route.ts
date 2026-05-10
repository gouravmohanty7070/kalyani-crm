import { NextResponse, type NextRequest } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'

/**
 * GET /api/lookup-user?email=someone@example.com
 *
 * Looks up a user by email via the admin API (service role key).
 * The profiles table doesn't store email, so this is necessary
 * for the "add member by email" workflow.
 */
export async function GET(request: NextRequest) {
  const email = request.nextUrl.searchParams.get('email')?.trim().toLowerCase()

  if (!email) {
    return NextResponse.json({ error: 'Email is required' }, { status: 400 })
  }

  // Verify the caller is authenticated
  const supabase = await createClient()
  const { data: { user: caller } } = await supabase.auth.getUser()
  if (!caller) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const admin = await createServiceClient()

    // Iterate through users looking for the email match.
    // Supabase admin listUsers paginates; we check up to 1000.
    const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 })

    if (error) {
      return NextResponse.json(
        { error: 'Server configuration error. Service role key may be missing.' },
        { status: 500 },
      )
    }

    const match = data.users.find((u) => u.email?.toLowerCase() === email)

    if (!match) {
      return NextResponse.json(
        { error: 'No user found with this email. They need to sign up first.' },
        { status: 404 },
      )
    }

    return NextResponse.json({ userId: match.id })
  } catch {
    return NextResponse.json(
      { error: 'Failed to look up user. Check server configuration.' },
      { status: 500 },
    )
  }
}
