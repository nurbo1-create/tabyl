// API-ді React контексті арқылы барлық компоненттерге береміз (тесттерде оны mock-пен ауыстыруға болады).

import { createContext, use } from 'react'
import type { ReactNode } from 'react'
import type { AuthApi } from './auth'
import type { ListingsApi } from './listings'

export interface Api {
  listings: ListingsApi
  auth: AuthApi
  /** Интерфейс синтетикалық деректермен жұмыс істесе, true (тек MOCK). */
  isMock: boolean
  /** Тек MOCK: кіру бетінде көрсетілетін синтетикалық демо аккаунт. */
  demoAccount?: { email: string; password: string }
}

const ApiContext = createContext<Api | null>(null)

export function ApiProvider({ api, children }: { api: Api; children: ReactNode }) {
  return <ApiContext value={api}>{children}</ApiContext>
}

/** Компонент ішінде API-ді алу; ApiProvider-сыз шақырылса, қате береді. */
export function useApi(): Api {
  const api = use(ApiContext)
  if (!api) throw new Error('useApi must be used inside <ApiProvider>')
  return api
}
