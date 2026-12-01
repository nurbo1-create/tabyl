import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { ApiProvider } from '../src/api/ApiProvider'
import type { Api } from '../src/api/ApiProvider'
import type { ListingsApi } from '../src/api/listings'
import { createMockListingsApi } from '../src/api/mockListings'
import { routes } from '../src/app/routes'
import { I18nProvider } from '../src/i18n/I18nProvider'
import type { Locale } from '../src/i18n/I18nProvider'

export function renderApp(
  path = '/',
  locale?: Locale,
  options: { listings?: ListingsApi; isMock?: boolean } = {},
) {
  const api: Api = {
    listings: options.listings ?? createMockListingsApi(undefined, 0),
    isMock: options.isMock ?? false,
  }
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const result = render(
    <ApiProvider api={api}>
      <I18nProvider initialLocale={locale}>
        <RouterProvider router={router} />
      </I18nProvider>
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
    ...overrides,
  }
}
