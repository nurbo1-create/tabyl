import { PHOTO_MAX_BYTES, PHOTO_TYPES } from '../../api/types'
import type { Category, ContactMethod, ListingType, NewListingInput } from '../../api/types'
import type { MessageKey } from '../../i18n/kk'
import { contactHref } from './contactHref'

export interface ListingFormValues {
  type: ListingType
  title: string
  category: Category | ''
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

export const EMPTY_LISTING_FORM: ListingFormValues = {
  type: 'LOST',
  title: '',
  category: '',
  description: '',
  city: '',
  approximate_location: '',
  event_date: '',
  contact_consent: false,
  contact_method: 'TELEGRAM',
  contact_value: '',
  photo: null,
}

/** Order in which errors are listed and focused. */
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

export function validatePhoto(file: File | null): MessageKey | undefined {
  if (!file) return undefined
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return 'form.error.photoType'
  if (file.size > PHOTO_MAX_BYTES) return 'form.error.photoSize'
  return undefined
}

/** Client-side checks mirroring the contract (5.3). The server stays the authority. */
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

  if (values.contact_consent) {
    if (!contact) errors.contact_value = 'form.error.required'
    else if (contact.length < 3 || contact.length > 100) errors.contact_value = 'form.error.contactLength'
    else if (!contactHref(values.contact_method, contact)) errors.contact_value = 'form.error.contactFormat'
  }

  return errors
}

/** Builds the API body. Contact fields are left out entirely without consent. */
export function toNewListingInput(values: ListingFormValues): NewListingInput {
  const input: NewListingInput = {
    type: values.type,
    title: values.title.trim(),
    category: values.category as Category,
    description: values.description.trim(),
    city: values.city.trim(),
    contact_consent: values.contact_consent,
  }
  const place = values.approximate_location.trim()
  if (place) input.approximate_location = place
  if (values.event_date) input.event_date = values.event_date
  if (values.contact_consent) {
    input.contact_method = values.contact_method
    input.contact_value = values.contact_value.trim()
  }
  return input
}

/** Today's date in Kazakhstan (UTC+5) as YYYY-MM-DD. */
export function todayInKazakhstan(now = Date.now()): string {
  return new Date(now + 5 * 3_600_000).toISOString().slice(0, 10)
}
