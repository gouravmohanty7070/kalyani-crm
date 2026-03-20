// NOTE: For development, disable email confirmation in Supabase Dashboard:
// Authentication → Providers → Email → Toggle OFF "Confirm email"
// When disabled, signUp returns a session immediately and the user is sent
// directly to /projects. When enabled, the user sees a "check your email"
// screen and must verify before signing in.

'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, Mail, Lock, User } from 'lucide-react'
import toast from 'react-hot-toast'
import { createClient } from '@/lib/supabase/client'
import { signupSchema, type SignupInput } from '@/lib/validations/daily-log'
import { mapAuthError } from '@/lib/auth-errors'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

export default function SignupPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
  })

  async function onSubmit(values: SignupInput) {
    const supabase = createClient()

    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: {
          // Picked up by the handle_new_user trigger — do NOT pass role here.
          // The trigger always bootstraps with 'supervisor'; promotion is admin-only.
          full_name: values.full_name,
        },
        emailRedirectTo: `${window.location.origin}/api/auth/callback`,
      },
    })

    if (error) {
      toast.error(mapAuthError(error.message))
      return
    }

    if (data.session) {
      // Email confirmation is disabled → session granted immediately.
      toast.success('Account created! Welcome to Kalyani CRM.')
      window.location.href = '/projects'
    } else {
      // Email confirmation is enabled → user must verify email first.
      setAwaitingConfirmation(true)
    }
  }

  if (awaitingConfirmation) {
    return (
      <div className="animate-fade-in text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100">
          <svg
            className="h-7 w-7 text-green-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-stone-900">Check your email</h2>
        <p className="mt-2 text-sm text-stone-500">
          We sent a confirmation link to your email address. Click it to activate your account.
        </p>
        <p className="mt-6 text-sm">
          <Link href="/login" className="font-medium text-brand-600 hover:text-brand-500">
            Back to sign in
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-stone-900">Create account</h1>
        <p className="mt-1.5 text-sm text-stone-500">Join Kalyani CRM to manage your projects</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Full Name"
          type="text"
          autoComplete="name"
          placeholder="Rajesh Kumar"
          leftIcon={<User className="h-4 w-4" />}
          error={errors.full_name?.message}
          {...register('full_name')}
        />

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

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Min. 8 characters"
          leftIcon={<Lock className="h-4 w-4" />}
          rightIcon={
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="text-stone-400 hover:text-stone-600"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          hint="Minimum 8 characters"
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" className="mt-2 w-full" size="lg" isLoading={isSubmitting}>
          Create Account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-stone-500">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-brand-600 hover:text-brand-500">
          Sign in
        </Link>
      </p>
    </div>
  )
}
