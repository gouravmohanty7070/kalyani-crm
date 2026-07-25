'use client'

import { useCallback, useEffect, useState } from 'react'
import { Bell, BellOff, X } from 'lucide-react'
import { subscribeToPush } from '@/lib/push'

const DISMISS_KEY = 'push-prompt-dismissed-at'
const DISMISS_DAYS = 14

function isDismissed(): boolean {
  if (typeof window === 'undefined') return true
  const raw = localStorage.getItem(DISMISS_KEY)
  if (!raw) return false
  const daysSince = (Date.now() - parseInt(raw, 10)) / (1000 * 60 * 60 * 24)
  return daysSince < DISMISS_DAYS
}

function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

/**
 * Asks once for phone notification permission after login, and silently
 * re-registers the push subscription when permission was already granted
 * (e.g. after a reinstall or cookie clear).
 *
 * On iPhone, Web Push only works when the app is added to the Home Screen
 * (iOS 16.4+). Android Chrome works from the browser or the installed PWA.
 */
export function PushPrompt() {
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!pushSupported()) return

    let cancelled = false

    async function sync() {
      const permission = Notification.permission

      // Already allowed — keep the subscription fresh without asking again.
      if (permission === 'granted') {
        await subscribeToPush()
        return
      }

      if (permission === 'denied' || isDismissed()) return

      // Give the dashboard a moment to settle so this doesn't fight the
      // install banner on first visit.
      await new Promise((r) => setTimeout(r, 1800))
      if (!cancelled) setVisible(true)
    }

    void sync()
    return () => {
      cancelled = true
    }
  }, [])

  const handleEnable = useCallback(async () => {
    setBusy(true)
    const ok = await subscribeToPush()
    setBusy(false)
    setVisible(false)
    if (!ok) {
      // Permission denied or unsupported — don't nag for two weeks.
      localStorage.setItem(DISMISS_KEY, String(Date.now()))
    }
  }, [])

  const handleDismiss = useCallback(() => {
    setVisible(false)
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
  }, [])

  if (!visible) return null

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 animate-slide-up lg:bottom-6 lg:left-auto lg:right-6 lg:max-w-sm">
      <div className="flex items-start gap-3 rounded-xl bg-surface-container p-4 inner-glow">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Bell className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-on-surface">Enable phone alerts</p>
          <p className="mt-0.5 text-xs text-muted">
            Get notified about task updates, daily logs and material issues even when the app is
            closed.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={handleEnable}
              disabled={busy}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-background transition-opacity disabled:opacity-60"
            >
              {busy ? 'Enabling…' : 'Allow notifications'}
            </button>
            <button
              onClick={handleDismiss}
              disabled={busy}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:text-on-surface"
            >
              Not now
            </button>
          </div>
        </div>
        <button
          onClick={handleDismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded p-1 text-muted hover:text-on-surface"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

/** Compact toggle used inside the account menu / profile sheet. */
export function PushToggle({ className }: { className?: string }) {
  const [state, setState] = useState<'loading' | 'unsupported' | 'denied' | 'off' | 'on'>('loading')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!pushSupported()) {
      setState('unsupported')
      return
    }
    if (Notification.permission === 'denied') {
      setState('denied')
      return
    }
    if (Notification.permission === 'granted') {
      void subscribeToPush().then((ok) => setState(ok ? 'on' : 'off'))
      return
    }
    setState('off')
  }, [])

  const handleEnable = useCallback(async () => {
    setBusy(true)
    const ok = await subscribeToPush()
    setState(ok ? 'on' : Notification.permission === 'denied' ? 'denied' : 'off')
    setBusy(false)
  }, [])

  if (state === 'loading' || state === 'unsupported') return null

  if (state === 'denied') {
    return (
      <p className={className}>
        <span className="flex items-center gap-2 text-xs text-muted">
          <BellOff className="h-3.5 w-3.5" />
          Notifications blocked in browser settings
        </span>
      </p>
    )
  }

  if (state === 'on') {
    return (
      <p className={className}>
        <span className="flex items-center gap-2 text-xs text-primary">
          <Bell className="h-3.5 w-3.5" />
          Phone alerts on
        </span>
      </p>
    )
  }

  return (
    <button
      onClick={handleEnable}
      disabled={busy}
      className={className}
    >
      <span className="flex items-center gap-2 text-xs font-medium text-on-surface">
        <Bell className="h-3.5 w-3.5 text-muted" />
        {busy ? 'Enabling…' : 'Turn on phone alerts'}
      </span>
    </button>
  )
}
