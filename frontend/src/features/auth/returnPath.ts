/** Кіргеннен кейін қайда оралу керек. Router state-те сақталады, storage-та емес. */
export interface FromState {
  from?: string
}

/** Қайту мекенжайы тек осы қосымшаның ішіндегі жол бола алады (open redirect-тен қорғау). */
export function safeReturnPath(state: unknown, fallback = '/'): string {
  const from = (state as FromState | null)?.from
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.startsWith('/\\')) return fallback
  // Кіру/тіркелу бетіне қайта жібермейміз, әйтпесе айналым пайда болады.
  if (from.startsWith('/login') || from.startsWith('/register')) return fallback
  return from
}
