'use client'

import { useEffect, useState } from 'react'
import { useAuthStore } from '@/store/auth.store'
import { createClient } from '@/lib/supabase/client'

export function useUser() {
  const { user, profile, isLoading, setUser, setProfile, setLoading } = useAuthStore()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const supabase = createClient()

    async function loadProfile() {
      setLoading(true)
      setError(null)

      const {
        data: { user: authUser },
        error: userErr,
      } = await supabase.auth.getUser()

      if (userErr || !authUser) {
        setUser(null)
        setProfile(null)
        return
      }

      setUser(authUser)

      const { data, error: profileErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single()

      if (profileErr) {
        setError('Failed to load profile.')
        setProfile(null)
        return
      }

      setProfile(data)
    }

    loadProfile()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        setUser(null)
        setProfile(null)
        return
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        setUser(session.user)
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single()
        setProfile(data ?? null)
      }
    })

    return () => subscription.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return {
    user,
    profile,
    role: profile?.role ?? null,
    isLoading,
    error,
  }
}
