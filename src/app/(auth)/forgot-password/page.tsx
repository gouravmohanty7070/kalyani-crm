'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Mail } from 'lucide-react'
import toast from 'react-hot-toast'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/client'
import { mapAuthError } from '@/lib/auth-errors'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email address'),
})

type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>

export default function ForgotPasswordPage() {
  const [emailSent, setEmailSent] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
  })

  async function onSubmit(values: ForgotPasswordInput) {
    const supabase = createClient()

    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/api/auth/callback?next=/reset-password`,
    })

    // Never reveal whether an account exists — only surface transport-level
    // failures (rate limits, network) and show the same success state otherwise.
    if (error) {
      toast.error(mapAuthError(error.message))
      return
    }

    setEmailSent(true)
  }

  if (emailSent) {
    return (
      <div className="animate-fade-in text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-status-completed/15">
          <svg
            className="h-7 w-7 text-status-completed"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="font-headline text-xl font-bold text-on-surface">Check your email</h2>
        <p className="mt-2 text-sm text-muted">
          If an account exists for that email address, we&apos;ve sent a link to reset your
          password. The link expires shortly, so use it soon.
        </p>
        <p className="mt-6 text-sm">
          <Link href="/login" className="font-medium text-primary hover:text-primary-container">
            Back to sign in
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-8 text-center">
        <h1 className="font-headline text-2xl font-bold text-primary">Forgot password</h1>
        <p className="mt-1.5 text-sm text-muted">
          Enter your email and we&apos;ll send you a link to reset your password
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          {...register('email')}
        />

        <Button type="submit" className="mt-2 w-full" size="lg" isLoading={isSubmitting}>
          Send Reset Link
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Remembered it?{' '}
        <Link href="/login" className="font-medium text-primary hover:text-primary-container">
          Back to sign in
        </Link>
      </p>
    </div>
  )
}
