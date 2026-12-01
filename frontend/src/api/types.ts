// Types from the proposed API contract v0.1 (master plan, section 5).
// Keep in sync with docs/api-contract.md once Абыл publishes it.

export const LISTING_TYPES = ['LOST', 'FOUND'] as const
export type ListingType = (typeof LISTING_TYPES)[number]

export const LISTING_STATUSES = ['ACTIVE', 'RETURNED'] as const
export type ListingStatus = (typeof LISTING_STATUSES)[number]

export const CATEGORIES = [
  'DOCUMENTS',
  'ELECTRONICS',
  'KEYS',
  'CLOTHING',
  'PETS',
  'ACCESSORIES',
  'OTHER',
] as const
export type Category = (typeof CATEGORIES)[number]

export const CONTACT_METHODS = ['PHONE', 'EMAIL', 'TELEGRAM'] as const
export type ContactMethod = (typeof CONTACT_METHODS)[number]

/** Item of GET /listings. Never carries contact data. */
export interface ListingSummary {
  id: string
  type: ListingType
  title: string
  category: Category
  city: string
  status: ListingStatus
  photo_url: string | null
  created_at: string
}

/**
 * GET /listings/{id}. contact_method/contact_value are null unless the author
 * gave contact_consent; the frontend shows them only when both are present.
 */
export interface ListingDetails extends ListingSummary {
  description: string
  approximate_location: string | null
  event_date: string | null
  contact_method: ContactMethod | null
  contact_value: string | null
  updated_at: string
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface ListingQuery {
  q?: string
  type?: ListingType
  category?: Category
  city?: string
  page?: number
  page_size?: number
}

/** POST /listings body. contact_* are sent only with contact_consent=true. */
export interface NewListingInput {
  type: ListingType
  title: string
  category: Category
  description: string
  city: string
  approximate_location?: string
  event_date?: string
  contact_consent: boolean
  contact_method?: ContactMethod
  contact_value?: string
}

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

/** Public user (5.1). `email` comes only from GET /auth/me for the signed-in user. */
export interface User {
  id: string
  display_name: string
  created_at: string
  email?: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput extends LoginInput {
  display_name: string
}
