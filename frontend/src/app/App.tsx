// Қосымшаның түбірлік компоненті. Провайдерлердің реті маңызды:
// ApiProvider (сервермен байланыс) → AuthProvider (кім кірген) → I18nProvider (тіл) → маршрутизатор.

import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { ApiProvider } from '../api/ApiProvider'
import { createApi } from '../api/createApi'
import { AuthProvider } from '../features/auth/AuthProvider'
import { I18nProvider } from '../i18n/I18nProvider'
import { routes } from './routes'

const router = createBrowserRouter(routes)
// API бір рет жасалады: әдепкіде нақты backend, VITE_API_MODE=mock болса синтетикалық деректер.
const api = createApi()

export function App() {
  return (
    <ApiProvider api={api}>
      <AuthProvider>
        <I18nProvider>
          <RouterProvider router={router} />
        </I18nProvider>
      </AuthProvider>
    </ApiProvider>
  )
}
