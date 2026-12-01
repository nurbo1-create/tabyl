// Auth API: тіркелу, кіру, шығу және ағымдағы пайдаланушыны алу.

import { ApiError } from './errors'
import { requestJson } from './http'
import type { LoginInput, RegisterInput, User } from './types'

/**
 * Сессия backend орнататын HttpOnly cookie-де сақталады (5.1); бұл клиент
 * токенді ешқашан көрмейді және сақтамайды.
 */
export interface AuthApi {
  /** Ағымдағы пайдаланушы, ал кірмеген болса null (401). */
  me(signal?: AbortSignal): Promise<User | null>
  login(input: LoginInput): Promise<User>
  register(input: RegisterInput): Promise<User>
  logout(): Promise<void>
}

// POST сұранысының JSON денесін дайындайтын көмекші.
const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

/** Нақты backend-ке сұраныс жіберетін іске асыру. */
export const httpAuthApi: AuthApi = {
  async me(signal) {
    try {
      return await requestJson<User>('/auth/me', { signal })
    } catch (error) {
      // 401 қате емес: бұл жай ғана қонақ.
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
  login: (input) => requestJson<User>('/auth/login', json(input)),
  register: (input) => requestJson<User>('/auth/register', json(input)),
  logout: () => requestJson<void>('/auth/logout', { method: 'POST' }),
}
