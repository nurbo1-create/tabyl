/*
 * ТЕК MOCK: келісімшартты (5.1) қайталайтын жадтағы auth, экрандарды BE-02/BE-03
 * дайын болғанға дейін жасау үшін. Ештеңе сақталмайды: бетті жаңартсаң, шығып кетесің.
 * Демо аккаунт синтетикалық және тек mock жинағында болады.
 */
import type { AuthApi } from './auth'
import { ApiError } from './errors'
import { wait } from './mockListings'
import type { MockSession } from './mockSession'
import type { User } from './types'

export const DEMO_USER: Required<User> = {
  id: '00000000-0000-4000-9000-000000000001',
  display_name: 'Demo Student',
  email: 'demo@example.com',
  created_at: '2026-11-01T09:00:00Z',
}
export const DEMO_PASSWORD = 'demo-password'

/** Mock 429 қайтарғанға дейінгі қатарынан сәтсіз кірулер саны (backend лимиті сияқты). */
const MAX_FAILED_LOGINS = 5

interface StoredUser {
  user: Required<User>
  password: string
}

const normalize = (email: string) => email.trim().toLowerCase()
const publicUser = ({ id, display_name, created_at }: User): User => ({ id, display_name, created_at })

export function createMockAuthApi(session: MockSession, latencyMs = 250): AuthApi {
  const users = new Map<string, StoredUser>([
    [DEMO_USER.email, { user: DEMO_USER, password: DEMO_PASSWORD }],
  ])
  let failedLogins = 0

  const current = () => [...users.values()].find(({ user }) => user.id === session.userId)?.user ?? null

  return {
    async me(signal) {
      await wait(latencyMs, signal)
      const user = current()
      return user ? { ...user } : null
    },

    async login({ email, password }) {
      await wait(latencyMs)
      if (failedLogins >= MAX_FAILED_LOGINS) throw new ApiError(429, 'Too many login attempts')
      const stored = users.get(normalize(email))
      if (!stored || stored.password !== password) {
        failedLogins += 1
        throw new ApiError(401, 'Invalid email or password')
      }
      failedLogins = 0
      session.userId = stored.user.id
      return publicUser(stored.user)
    },

    async register({ display_name, email, password }) {
      await wait(latencyMs)
      const key = normalize(email)
      if (password.length < 8) throw new ApiError(422, 'Password must have at least 8 characters')
      if (users.has(key)) throw new ApiError(409, 'Email is already registered')
      const user: Required<User> = {
        id: crypto.randomUUID(),
        display_name: display_name.trim(),
        email: key,
        created_at: new Date().toISOString(),
      }
      users.set(key, { user, password })
      return publicUser(user)
    },

    async logout() {
      await wait(latencyMs)
      session.userId = null
    },
  }
}
