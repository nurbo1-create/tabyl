// API келісімшартының түрлері (мастер-жоспар, 5-бөлім; docs/api-contract.md).
// Backend өзгерсе, бұл файлды да сәйкестендіру керек.

// LOST: жоғалды, FOUND: табылды.
export const LISTING_TYPES = ['LOST', 'FOUND'] as const
export type ListingType = (typeof LISTING_TYPES)[number]

// ACTIVE: каталогта көрінеді; RETURNED: иесіне қайтарылды, каталогтан жасырылады.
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

/** GET /listings тізімінің элементі. Байланыс деректері мұнда ешқашан болмайды. */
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
 * GET /listings/{id}. Автор contact_consent бермесе, contact_method/contact_value null болады;
 * фронтенд оларды екеуі де бар болғанда ғана көрсетеді.
 */
export interface ListingDetails extends ListingSummary {
  description: string
  approximate_location: string | null
  event_date: string | null
  contact_method: ContactMethod | null
  contact_value: string | null
  updated_at: string
}

/** Беттерге бөлінген жауап: элементтер, жалпы саны, бет нөмірі және өлшемі. */
export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

/** Каталог сүзгілері: сөз, түр, санат, қала және бет. */
export interface ListingQuery {
  q?: string
  type?: ListingType
  category?: Category
  city?: string
  page?: number
  page_size?: number
}

/** POST /listings денесі. contact_* тек contact_consent=true болғанда жіберіледі. */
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

// Фото шектеулері: ең көбі 5 МБ, тек JPEG, PNG немесе WebP (сервер де тексереді).
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

/** Жария пайдаланушы (5.1). `email` тек кірген пайдаланушыға GET /auth/me арқылы келеді. */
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
