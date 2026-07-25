import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/types/database'

let browserClient: ReturnType<typeof createBrowserClient<Database>> | null = null

/**
 * Returns the shared browser client.
 *
 * This must be a singleton: a fresh instance on every call gives every hook a
 * new object identity, so effects that list the client as a dependency (the
 * realtime subscriptions) tore down and reopened their WebSocket on every
 * render. It also means one auth listener and one socket per tab instead of
 * dozens.
 */
export function createClient() {
  if (!browserClient) {
    browserClient = createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )
  }
  return browserClient
}

export type TypedClient = ReturnType<typeof createClient>
