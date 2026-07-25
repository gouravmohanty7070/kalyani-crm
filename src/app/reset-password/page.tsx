'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, Lock } from 'lucide-react'
import toast from 'react-hot-toast'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/client'
import { mapAuthError } from '@/lib/auth-errors'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

const resetPasswordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Password must be at least 8 characters'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

type ResetPasswordInput = z.infer<typeof resetPasswordSchema>

type SessionState = 'checking' | 'valid' | 'invalid'

function ResetPasswordForm() {
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
  })

  async function onSubmit(values: ResetPasswordInput) {
    const supabase = createClient()

    const { error } = await supabase.auth.updateUser({ password: values.password })

    if (error) {
      toast.error(mapAuthError(error.message))
      return
    }

    toast.success('Password updated. You are now signed in.')
    window.location.href = '/projects'
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-8 text-center">
        <h1 className="font-headline text-2xl font-bold text-primary">Set new password</h1>
        <p className="mt-1.5 text-sm text-muted">Choose a new password for your account</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="New password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Min. 8 characters"
          leftIcon={<Lock className="h-4 w-4" />}
          rightIcon={
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="text-muted hover:text-on-surface"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          hint="Minimum 8 characters"
          error={errors.password?.message}
          {...register('password')}
        />

        <Input
          label="Confirm password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="••••••••"
          leftIcon={<Lock className="h-4 w-4" />}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" className="mt-2 w-full" size="lg" isLoading={isSubmitting}>
          Update Password
        </Button>
      </form>
    </div>
  )
}

function InvalidLink() {
  return (
    <div className="animate-fade-in text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-error/15">
        <svg
          className="h-7 w-7 text-error"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
          />
        </svg>
      </div>
      <h2 className="font-headline text-xl font-bold text-on-surface">
        This reset link is invalid or has expired
      </h2>
      <p className="mt-2 text-sm text-muted">
        Reset links can only be used once and expire after a short while. Request a new one to
        continue.
      </p>
      <p className="mt-6 text-sm">
        <Link
          href="/forgot-password"
          className="font-medium text-primary hover:text-primary-container"
        >
          Request a new reset link
        </Link>
      </p>
    </div>
  )
}

export default function ResetPasswordPage() {
  const [sessionState, setSessionState] = useState<SessionState>('checking')

  useEffect(() => {
    let cancelled = false

    async function checkSession() {
      const supabase = createClient()
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (cancelled) return
      setSessionState(session ? 'valid' : 'invalid')
    }

    void checkSession()

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex justify-center">
            <Image
              src="/logo.png"
              alt="Kalyani Construction Management"
              width={56}
              height={56}
              className="rounded-xl"
            />
          </div>
          <div className="rounded-xl bg-surface-container inner-glow p-6">
            {sessionState === 'checking' && (
              <div className="animate-pulse h-64 rounded-xl bg-surface-input" />
            )}
            {sessionState === 'valid' && <ResetPasswordForm />}
            {sessionState === 'invalid' && <InvalidLink />}
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-muted">
        &copy; {new Date().getFullYear()} Kalyani Constructions. All rights reserved.
      </footer>
    </div>
  )
}
