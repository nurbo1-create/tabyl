import type { RouteObject } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { RequireAuth } from '../features/auth/RequireAuth'
import { CatalogPage } from '../pages/CatalogPage'
import { ListingDetailsPage } from '../pages/ListingDetailsPage'
import { LoginPage } from '../pages/LoginPage'
import { MyListingsPage } from '../pages/MyListingsPage'
import { NewListingPage } from '../pages/NewListingPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { RegisterPage } from '../pages/RegisterPage'

// Route table from the master plan, section 7.
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <CatalogPage /> },
      { path: 'listings/:id', element: <ListingDetailsPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      {
        // Creating a listing and managing your own need a session (US-03, US-10).
        element: <RequireAuth />,
        children: [
          { path: 'listings/new', element: <NewListingPage /> },
          { path: 'my-listings', element: <MyListingsPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
