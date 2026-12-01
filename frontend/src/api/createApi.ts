import type { Api } from './ApiProvider'
import { httpAuthApi } from './auth'
import { httpListingsApi } from './listings'
import { DEMO_PASSWORD, DEMO_USER } from './mockAuth'
import { createMockBackend } from './mockBackend'

/**
 * Әдепкіде нақты backend қолданылады. Синтетикалық деректер тек жинақта
 * VITE_API_MODE=mock анық көрсетілгенде қосылады (`npm run dev:mock`).
 */
export function createApi(mode: string | undefined = import.meta.env.VITE_API_MODE): Api {
  if (mode === 'mock') {
    return {
      ...createMockBackend(),
      isMock: true,
      demoAccount: { email: DEMO_USER.email, password: DEMO_PASSWORD },
    }
  }
  return { listings: httpListingsApi, auth: httpAuthApi, isMock: false }
}
