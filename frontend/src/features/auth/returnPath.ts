/** Where to go back after signing in. Stored in router state, never in storage. */
export interface FromState {
  from?: string
}

/** Only same-app paths are allowed as a return target (no open redirect). */
export function safeReturnPath(state: unknown, fallback = '/'): string {
  const from = (state as FromState | null)?.from
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.startsWith('/\\')) return fallback
  if (from.startsWith('/login') || from.startsWith('/register')) return fallback
  return from
}
