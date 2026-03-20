/**
 * Maps raw Supabase auth error messages to user-friendly strings.
 * Never expose internal Supabase details to the UI.
 */
export function mapAuthError(message: string): string {
  if (message.includes('Invalid login credentials'))
    return 'Incorrect email or password.'
  if (message.includes('Email not confirmed'))
    return 'Please verify your email before signing in.'
  if (message.includes('User already registered'))
    return 'An account with this email already exists. Try signing in.'
  if (message.includes('Password should be at least') || message.includes('password'))
    return 'Password is too weak. Use at least 8 characters with mixed characters.'
  if (message.includes('Unable to validate email') || message.includes('invalid email'))
    return 'Please enter a valid email address.'
  if (message.includes('signup is disabled'))
    return 'New registrations are currently disabled. Contact your administrator.'
  if (message.includes('rate limit') || message.includes('Too many requests'))
    return 'Too many attempts. Please wait a moment and try again.'
  if (message.includes('Network') || message.includes('fetch') || message.includes('Failed'))
    return 'Network error. Check your connection and try again.'
  return 'Something went wrong. Please try again.'
}
