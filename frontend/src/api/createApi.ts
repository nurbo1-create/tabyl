import type { Api } from './ApiProvider'
import { httpListingsApi } from './listings'
import { createMockListingsApi } from './mockListings'

/**
 * The real backend is the default. Synthetic data is used only when the build
 * explicitly sets VITE_API_MODE=mock (`npm run dev:mock`).
 */
export function createApi(mode: string | undefined = import.meta.env.VITE_API_MODE): Api {
  if (mode === 'mock') {
    return { listings: createMockListingsApi(), isMock: true }
  }
  return { listings: httpListingsApi, isMock: false }
}
