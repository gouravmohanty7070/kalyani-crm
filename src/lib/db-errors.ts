/**
 * Turns Postgres/PostgREST errors into something a site engineer can act on.
 *
 * Raw messages like "violates foreign key constraint
 * purchase_requests_project_id_fkey" were reaching the UI as toasts.
 */

interface MaybePostgrestError {
  code?: string
  message?: string
  details?: string | null
}

const MESSAGES: Record<string, string> = {
  '23503': 'Some linked records are still using this. Remove them first, then try again.',
  '23505': 'That already exists.',
  '23514': "Those values aren't allowed.",
  '23502': 'A required field is missing.',
  '42501': "You don't have permission to do this.",
  '22P02': 'One of the values is in the wrong format.',
  PGRST116: 'That record no longer exists.',
}

export function friendlyDbError(error: unknown, fallback = 'Something went wrong'): string {
  if (!error) return fallback

  const err = error as MaybePostgrestError
  if (err.code && MESSAGES[err.code]) return MESSAGES[err.code]

  const message = err.message ?? (error instanceof Error ? error.message : '')
  if (!message) return fallback

  // Errors that already travelled through `new Error(error.message)` have lost
  // their code, so fall back to matching the text Postgres produces.
  if (message.includes('foreign key constraint')) return MESSAGES['23503']
  if (message.includes('duplicate key value')) return MESSAGES['23505']
  if (message.includes('row-level security')) return MESSAGES['42501']
  if (message.includes('violates check constraint')) return MESSAGES['23514']

  return message
}
