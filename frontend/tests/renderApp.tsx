import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { routes } from '../src/app/routes'
import { I18nProvider } from '../src/i18n/I18nProvider'
import type { Locale } from '../src/i18n/I18nProvider'

export function renderApp(path = '/', locale?: Locale) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const result = render(
    <I18nProvider initialLocale={locale}>
      <RouterProvider router={router} />
    </I18nProvider>,
  )
  return { router, ...result }
}
