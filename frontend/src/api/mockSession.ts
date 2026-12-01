/** MOCK ONLY — who is "signed in" to the in-memory backend. Lives in memory, never in storage. */
export interface MockSession {
  userId: string | null
}
