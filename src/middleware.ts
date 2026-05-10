import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Only run middleware on app routes.
     * Explicitly list the routes that need auth checking.
     */
    '/',
    '/projects/:path*',
    '/daily-log/:path*',
    '/inventory/:path*',
    '/reports/:path*',
    '/settings/:path*',
    '/login',
    '/signup',
  ],
}
