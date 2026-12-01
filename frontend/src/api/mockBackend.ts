import type { AuthApi } from './auth'
import type { ListingsApi } from './listings'
import { createMockAuthApi, DEMO_USER } from './mockAuth'
import { createMockListingsApi, createMockRecords } from './mockListings'
import type { MockSession } from './mockSession'

/**
 * MOCK ONLY — auth and listings sharing one in-memory session, so signing in
 * on the mock changes what the listings mock allows.
 */
export function createMockBackend({
  latencyMs = 250,
  signedIn = false,
}: { latencyMs?: number; signedIn?: boolean } = {}): { listings: ListingsApi; auth: AuthApi } {
  const session: MockSession = { userId: signedIn ? DEMO_USER.id : null }
  return {
    listings: createMockListingsApi(createMockRecords(DEMO_USER.id), session, latencyMs),
    auth: createMockAuthApi(session, latencyMs),
  }
}
