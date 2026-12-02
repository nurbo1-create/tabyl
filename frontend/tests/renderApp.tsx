import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { ApiProvider } from '../src/api/ApiProvider'
import type { Api } from '../src/api/ApiProvider'
import type { AuthApi } from '../src/api/auth'
import type { ListingsApi } from '../src/api/listings'
import { DEMO_USER } from '../src/api/mockAuth'
import { createMockBackend } from '../src/api/mockBackend'
import type { User } from '../src/api/types'
import { routes } from '../src/app/routes'
import { AuthProvider } from '../src/features/auth/AuthProvider'
import { I18nProvider } from '../src/i18n/I18nProvider'
import type { Locale } from '../src/i18n/I18nProvider'

/** The signed-in user tests use; the same synthetic account the mock backend knows. */
export const TEST_USER: User = {
  id: DEMO_USER.id,
  display_name: DEMO_USER.display_name,
  created_at: DEMO_USER.created_at,
}

export interface RenderOptions {
  listings?: ListingsApi
  auth?: AuthApi
  isMock?: boolean
  /**
   * Who is signed in when the app starts. `null` (default) = anonymous,
   * `undefined` = ask auth.me() like the real app does.
   */
  user?: User | null
}

export function renderApp(path = '/', locale?: Locale, options: RenderOptions = {}) {
  const initialUser = 'user' in options ? options.user : null
  const backend = createMockBackend({ latencyMs: 0, signedIn: Boolean(initialUser) })
  const api: Api = {
    listings: options.listings ?? backend.listings,
    auth: options.auth ?? backend.auth,
    isMock: options.isMock ?? false,
  }
  const [pathname, query] = path.split('?')
  const router = createMemoryRouter(routes, {
    initialEntries: [{ pathname, search: query ? `?${query}` : '' }],
  })
  const result = render(
    <ApiProvider api={api}>
      <AuthProvider initialUser={initialUser}>
        <I18nProvider initialLocale={locale}>
          <RouterProvider router={router} />
        </I18nProvider>
      </AuthProvider>
    </ApiProvider>,
  )
  return { router, api, ...result }
}

/** A ListingsApi whose methods all fail unless overridden. */
export function fakeListingsApi(overrides: Partial<ListingsApi> = {}): ListingsApi {
  const unexpected = (name: string) => vi.fn().mockRejectedValue(new Error(`${name} not stubbed`))
  return {
    list: unexpected('list'),
    get: unexpected('get'),
    create: unexpected('create'),
    uploadPhoto: unexpected('uploadPhoto'),
    mine: unexpected('mine'),
    update: unexpected('update'),
    remove: unexpected('remove'),
    markReturned: unexpected('markReturned'),
    // Сүзгідегі қалалар тізімі мен ұқсас хабарландырулар әдепкіде бос.
    cities: vi.fn().mockResolvedValue([]),
    matches: vi.fn().mockResolvedValue([]),
    ...overrides,
  }
}
