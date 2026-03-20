'use client'

import { useEffect } from 'react'
import { useAuthStore } from '@/store/auth.store'
import { createClient } from '@/lib/supabase/client'

export function useUser() {
  const { profile, isLoading, setProfile, setLoading } = useAuthStore()

  useEffect(() => {
    const supabase = createClient()

    async function loadProfile() {
      setLoading(true)
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setProfile(null)
        return
      }

      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single()

      setProfile(data ?? null)
    }

    loadProfile()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        setProfile(null)
        return
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single()
        setProfile(data ?? null)
      }
    })

    return () => subscription.unsubscribe()
  }, [setProfile, setLoading])

  return { profile, isLoading, role: profile?.role ?? null }
}
