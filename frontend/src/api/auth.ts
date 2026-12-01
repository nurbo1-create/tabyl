import { ApiError } from './errors'
import { requestJson } from './http'
import type { LoginInput, RegisterInput, User } from './types'

/**
 * Session lives in an HttpOnly cookie set by the backend (5.1); this client
 * never sees or stores a token.
 */
export interface AuthApi {
  /** Current user, or null when not signed in (401). */
  me(signal?: AbortSignal): Promise<User | null>
  login(input: LoginInput): Promise<User>
  register(input: RegisterInput): Promise<User>
  logout(): Promise<void>
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

// TODO(BE-03): add the CSRF header to POST requests once the mechanism is agreed.
export const httpAuthApi: AuthApi = {
  async me(signal) {
    try {
      return await requestJson<User>('/auth/me', { signal })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
  login: (input) => requestJson<User>('/auth/login', json(input)),
  register: (input) => requestJson<User>('/auth/register', json(input)),
  logout: () => requestJson<void>('/auth/logout', { method: 'POST' }),
}
