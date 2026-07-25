/**
 * Shared helpers for in-app and phone push notifications.
 * Kept free of React so API routes can reuse the same deep-link rules.
 */

export interface NotificationLinkInput {
  project_id?: string | null
  metadata?: Record<string, unknown> | null
}

/** Where a notification should take you when tapped. */
export function notificationHref(notification: NotificationLinkInput): string {
  const meta = notification.metadata ?? {}
  const projectId =
    typeof meta.project_id === 'string' ? meta.project_id : notification.project_id

  // Daily-log page is keyed by project + date.
  if (typeof meta.daily_log_id === 'string') {
    const params = new URLSearchParams()
    if (projectId) params.set('project_id', projectId)
    if (typeof meta.log_date === 'string') params.set('date', meta.log_date)
    const query = params.toString()
    return query ? `/daily-log?${query}` : '/daily-log'
  }

  if (meta.material || meta.qty) return '/inventory'
  if (projectId) return `/projects/${projectId}`
  return '/projects'
}
