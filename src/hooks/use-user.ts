'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/auth.store'
import { createClient } from '@/lib/supabase/client'
import type { Profile } from '@/types/index'
import type { User } from '@supabase/supabase-js'

async function fetchProfileFromServer(): Promise<{ user: User | null; profile: Profile | null }> {
  const res = await fetch('/api/profile')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<{ user: User | null; profile: Profile | null }>
}

// Module-level guard — survives across all component instances and React
// batched renders. Reset only on SIGNED_OUT so re-login re-fetches.
let profileFetchStarted = false

export function useUser() {
  const { user, profile, isLoading, setUser, setProfile, setLoading } = useAuthStore()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (profileFetchStarted) return
    profileFetchStarted = true

    const supabase = createClient()

    async function loadProfile() {
      setLoading(true)
      setError(null)

      try {
        const { user: authUser, profile: profileData } = await fetchProfileFromServer()

        if (!authUser) {
          setUser(null)
          setProfile(null)
          return
        }

        setUser(authUser)
        setProfile(profileData)
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load profile'
        toast.error(msg)
        setError(msg)
        setProfile(null)
      }
    }

    loadProfile()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event) => {
      if (event === 'SIGNED_OUT') {
        profileFetchStarted = false
        setUser(null)
        setProfile(null)
        return
      }

      if (event === 'SIGNED_IN') {
        try {
          const { user: authUser, profile: profileData } = await fetchProfileFromServer()
          if (authUser) setUser(authUser)
          setProfile(profileData)
        } catch {
          // Next manual refresh will retry
        }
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
