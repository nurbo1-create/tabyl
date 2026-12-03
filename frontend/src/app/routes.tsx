// Беттер маршруттары: қай мекенжай (URL) қай бетті ашады.

import type { RouteObject } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { RequireAuth } from '../features/auth/RequireAuth'
import { CatalogPage } from '../pages/CatalogPage'
import { EditListingPage } from '../pages/EditListingPage'
import { ListingDetailsPage } from '../pages/ListingDetailsPage'
import { LoginPage } from '../pages/LoginPage'
import { MyListingsPage } from '../pages/MyListingsPage'
import { NewListingPage } from '../pages/NewListingPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { RegisterPage } from '../pages/RegisterPage'

// Маршруттар кестесі мастер-жоспардың 7-бөлімінен алынған.
// Layout барлық беттерге ортақ тақырыпты, мәзірді және төменгі бөлікті береді.
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <CatalogPage /> },
      { path: 'listings/:id', element: <ListingDetailsPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      {
        // Хабарландыру беру және өз хабарландыруларын басқару үшін кіру қажет (US-03, US-10).
        element: <RequireAuth />,
        children: [
          { path: 'listings/new', element: <NewListingPage /> },
          // Өз хабарландыруын өңдеу (FR-16); тек автор сақтай алады, басқаға сервер 403 береді.
          { path: 'listings/:id/edit', element: <EditListingPage /> },
          { path: 'my-listings', element: <MyListingsPage /> },
        ],
      },
      // Басқа кез келген мекенжай: «Бет табылмады».
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
