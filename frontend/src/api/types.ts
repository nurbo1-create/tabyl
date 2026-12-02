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

// Заттың негізгі түсі (ЗЖ 5, WBS 1.4.2: түс бойынша сүзгі).
export const COLORS = [
  'BLACK',
  'WHITE',
  'GRAY',
  'RED',
  'BLUE',
  'GREEN',
  'YELLOW',
  'BROWN',
  'OTHER',
] as const
export type Color = (typeof COLORS)[number]

// newest: жарияланған уақыты бойынша; event_date: жоғалған/табылған күні бойынша.
export const SORT_ORDERS = ['newest', 'event_date'] as const
export type SortOrder = (typeof SORT_ORDERS)[number]

export const CONTACT_METHODS = ['PHONE', 'EMAIL', 'TELEGRAM'] as const
export type ContactMethod = (typeof CONTACT_METHODS)[number]

/** GET /listings тізімінің элементі. Байланыс деректері мұнда ешқашан болмайды. */
export interface ListingSummary {
  id: string
  type: ListingType
  title: string
  category: Category
  color: Color | null
  city: string
  event_date: string | null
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

/** Smart Matching нәтижесі: ықтимал сәйкес хабарландыру, балл (0–100) және себептері. */
export const MATCH_REASONS = ['category', 'color', 'city', 'date', 'words'] as const
export type MatchReason = (typeof MATCH_REASONS)[number]

export interface ListingMatch {
  listing: ListingSummary
  score: number
  reasons: MatchReason[]
}

/** Каталог сүзгілері: сөз (атау, сипаттама, орын), түр, санат, түс, қала, күндер, сұрыптау, бет. */
export interface ListingQuery {
  q?: string
  type?: ListingType
  category?: Category
  color?: Color
  city?: string
  date_from?: string
  date_to?: string
  sort?: SortOrder
  page?: number
  page_size?: number
}

/** POST /listings денесі. contact_* тек contact_consent=true болғанда жіберіледі. */
export interface NewListingInput {
  type: ListingType
  title: string
  category: Category
  color?: Color
  description: string
  city: string
  approximate_location?: string
  event_date?: string
  contact_consent: boolean
  contact_method?: ContactMethod
  contact_value?: string
}

/**
 * PATCH /listings/{id} денесі (FR-16): POST өрістерінің кез келген бөлігі.
 * Бос қалдырылған міндетті емес өрістер `null` болып жіберіледі, сонда сервер оларды тазалайды.
 */
export type ListingUpdateInput = Partial<
  Omit<NewListingInput, 'color' | 'approximate_location' | 'event_date'>
> & {
  color?: Color | null
  approximate_location?: string | null
  event_date?: string | null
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
