import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { HardHat } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: 'Sign In',
}

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    redirect('/projects')
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex h-16 items-center border-b border-[rgba(56,58,55,0.5)] px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl architectural-gradient">
            <HardHat className="h-5 w-5 text-background" />
          </div>
          <div>
            <p className="font-headline text-sm font-bold text-primary">Kalyani CRM</p>
            <p className="text-xs text-muted">Construction Management</p>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm rounded-xl bg-surface-container inner-glow p-6">{children}</div>
      </main>

      <footer className="py-4 text-center text-xs text-muted">
        &copy; {new Date().getFullYear()} Kalyani Constructions. All rights reserved.
      </footer>
    </div>
  )
}
