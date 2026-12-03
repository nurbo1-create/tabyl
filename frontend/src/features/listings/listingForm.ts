// Жаңа хабарландыру формасы: мәндер, браузердегі тексерулер және API денесіне түрлендіру.

import { PHOTO_MAX_BYTES, PHOTO_TYPES } from '../../api/types'
import type {
  Category,
  Color,
  ContactMethod,
  ListingDetails,
  ListingType,
  ListingUpdateInput,
  NewListingInput,
} from '../../api/types'
import type { MessageKey } from '../../i18n/kk'
import { contactHref } from './contactHref'

export interface ListingFormValues {
  type: ListingType
  title: string
  category: Category | ''
  color: Color | ''
  description: string
  city: string
  approximate_location: string
  event_date: string
  contact_consent: boolean
  contact_method: ContactMethod
  contact_value: string
  photo: File | null
}

export type ListingFormField = keyof ListingFormValues
export type ListingFormErrors = Partial<Record<ListingFormField, MessageKey>>

/** Форманың бастапқы мәндері: әдепкі түр «Жоғалды», байланыс тәсілі Telegram. */
export const EMPTY_LISTING_FORM: ListingFormValues = {
  type: 'LOST',
  title: '',
  category: '',
  color: '',
  description: '',
  city: '',
  approximate_location: '',
  event_date: '',
  contact_consent: false,
  contact_method: 'TELEGRAM',
  contact_value: '',
  photo: null,
}

/** Қателер тізімде көрсетілетін және фокус қойылатын рет. */
export const FIELD_ORDER: ListingFormField[] = [
  'type',
  'title',
  'category',
  'description',
  'city',
  'approximate_location',
  'event_date',
  'photo',
  'contact_value',
]

/** Фотоның түрі мен өлшемін тексереді (JPEG/PNG/WebP, 5 МБ дейін). */
export function validatePhoto(file: File | null): MessageKey | undefined {
  if (!file) return undefined
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return 'form.error.photoType'
  if (file.size > PHOTO_MAX_BYTES) return 'form.error.photoSize'
  return undefined
}

/** Келісімшартты (5.3) қайталайтын браузердегі тексерулер. Түпкілікті шешімді сервер қабылдайды. */
export function validateListingForm(values: ListingFormValues, today: string): ListingFormErrors {
  const errors: ListingFormErrors = {}
  const title = values.title.trim()
  const description = values.description.trim()
  const city = values.city.trim()
  const place = values.approximate_location.trim()
  const contact = values.contact_value.trim()

  if (!title) errors.title = 'form.error.required'
  else if (title.length < 3 || title.length > 120) errors.title = 'form.error.titleLength'

  if (!values.category) errors.category = 'form.error.required'

  if (!description) errors.description = 'form.error.required'
  else if (description.length < 10 || description.length > 2000) {
    errors.description = 'form.error.descriptionLength'
  }

  if (!city) errors.city = 'form.error.required'
  else if (city.length < 2 || city.length > 100) errors.city = 'form.error.cityLength'

  if (place.length > 200) errors.approximate_location = 'form.error.placeLength'

  if (values.event_date && values.event_date > today) errors.event_date = 'form.error.futureDate'

  const photoError = validatePhoto(values.photo)
  if (photoError) errors.photo = photoError

  // Байланыс тек келісім белгіленгенде тексеріледі.
  if (values.contact_consent) {
    if (!contact) errors.contact_value = 'form.error.required'
    else if (contact.length < 3 || contact.length > 100) errors.contact_value = 'form.error.contactLength'
    else if (!contactHref(values.contact_method, contact)) errors.contact_value = 'form.error.contactFormat'
  }

  return errors
}

/** API денесін құрады. Келісім болмаса, байланыс өрістері мүлде жіберілмейді. */
export function toNewListingInput(values: ListingFormValues): NewListingInput {
  const input: NewListingInput = {
    type: values.type,
    title: values.title.trim(),
    category: values.category as Category,
    description: values.description.trim(),
    city: values.city.trim(),
    contact_consent: values.contact_consent,
  }
  if (values.color) input.color = values.color
  const place = values.approximate_location.trim()
  if (place) input.approximate_location = place
  if (values.event_date) input.event_date = values.event_date
  if (values.contact_consent) {
    input.contact_method = values.contact_method
    input.contact_value = values.contact_value.trim()
  }
  return input
}

/** Өңдеу формасы үшін: бар хабарландырудан форма мәндерін жасайды (FR-16). */
export function fromListing(listing: ListingDetails): ListingFormValues {
  return {
    type: listing.type,
    title: listing.title,
    category: listing.category,
    color: listing.color ?? '',
    description: listing.description,
    city: listing.city,
    approximate_location: listing.approximate_location ?? '',
    event_date: listing.event_date ?? '',
    contact_consent: Boolean(listing.contact_method && listing.contact_value),
    contact_method: listing.contact_method ?? 'TELEGRAM',
    contact_value: listing.contact_value ?? '',
    photo: null,
  }
}

/**
 * PATCH денесі: жасау денесімен бірдей, бірақ тазаланған міндетті емес өрістер
 * `null` болып кетеді — әйтпесе сервер ескі мәнді қалдырар еді.
 */
export function toListingUpdateInput(values: ListingFormValues): ListingUpdateInput {
  const input = toNewListingInput(values)
  return {
    ...input,
    color: input.color ?? null,
    approximate_location: input.approximate_location ?? null,
    event_date: input.event_date ?? null,
  }
}

/** Қазақстандағы (UTC+5) бүгінгі күн, YYYY-MM-DD түрінде. */
export function todayInKazakhstan(now = Date.now()): string {
  return new Date(now + 5 * 3_600_000).toISOString().slice(0, 10)
}
