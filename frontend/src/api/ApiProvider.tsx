import { createContext, use } from 'react'
import type { ReactNode } from 'react'
import type { AuthApi } from './auth'
import type { ListingsApi } from './listings'

export interface Api {
  listings: ListingsApi
  auth: AuthApi
  /** True when the UI runs on synthetic data (MOCK ONLY). */
  isMock: boolean
  /** MOCK ONLY: synthetic demo account shown on the login page. */
  demoAccount?: { email: string; password: string }
}

const ApiContext = createContext<Api | null>(null)

export function ApiProvider({ api, children }: { api: Api; children: ReactNode }) {
  return <ApiContext value={api}>{children}</ApiContext>
}

export function useApi(): Api {
  const api = use(ApiContext)
  if (!api) throw new Error('useApi must be used inside <ApiProvider>')
  return api
}
