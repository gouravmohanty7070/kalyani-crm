import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { HardHat } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: 'Sign In',
}

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  // Belt-and-suspenders guard — middleware handles this too, but this
  // prevents any flash of the auth page for already-authenticated users.
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    redirect('/projects')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50">
      {/* Header */}
      <header className="flex h-16 items-center border-b border-stone-200 bg-white px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500">
            <HardHat className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-stone-900">Kalyani CRM</p>
            <p className="text-xs text-stone-500">Construction Management</p>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">{children}</div>
      </main>

      <footer className="py-4 text-center text-xs text-stone-400">
        &copy; {new Date().getFullYear()} Kalyani Constructions. All rights reserved.
      </footer>
    </div>
  )
}
