import type { Metadata } from 'next'
import Image from 'next/image'
import { redirect } from 'next/navigation'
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
          <Image
            src="/logo.png"
            alt="Kalyani"
            width={36}
            height={36}
            className="rounded-lg"
          />
          <div>
            <p className="font-headline text-sm font-bold text-primary">Kalyani</p>
            <p className="text-xs text-muted">Construction Management</p>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex justify-center">
            <Image
              src="/logo.png"
              alt="Kalyani - Construction Management"
              width={56}
              height={56}
              className="rounded-xl"
            />
          </div>
          <div className="rounded-xl bg-surface-container inner-glow p-6">{children}</div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-muted">
        &copy; {new Date().getFullYear()} Kalyani Constructions. All rights reserved.
      </footer>
    </div>
  )
}
