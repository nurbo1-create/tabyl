// Жаңа хабарландыру беру формасы. Алдымен хабарландыру жасалады, содан кейін фото бөлек жүктеледі.

import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApi } from '../api/ApiProvider'
import { ApiError } from '../api/errors'
import { CATEGORIES, COLORS, CONTACT_METHODS, LISTING_TYPES, PHOTO_TYPES } from '../api/types'
import { describedBy, FormField } from '../components/FormField'
import { PageHeader } from '../components/PageHeader'
import {
  EMPTY_LISTING_FORM,
  FIELD_ORDER,
  toListingUpdateInput,
  toNewListingInput,
  todayInKazakhstan,
  validateListingForm,
  validatePhoto,
} from '../features/listings/listingForm'
import type { ListingFormErrors, ListingFormValues } from '../features/listings/listingForm'
import { useI18n } from '../i18n/useI18n'
import type { MessageKey } from '../i18n/kk'
import styles from './NewListingPage.module.css'

/** Толық бетке берілетін күй: «жарияланды» не «сақталды» хабарламасы және фото жүктелмей қалды ма. */
export interface CreatedState {
  created: true
  photoFailed: boolean
  /** Өңдеуден кейін (FR-16): «жарияланды» орнына «өзгерістер сақталды». */
  updated?: boolean
}

/** Өңдеу режимі (FR-16, #40): бар хабарландырудың id-і, бастапқы мәндері және фотосы бар ма. */
export interface EditTarget {
  id: string
  initial: ListingFormValues
  hasPhoto: boolean
}

// Әр өрістің HTML id-і: қателер тізіміндегі сілтемелер мен фокус үшін.
const FIELD_IDS: Partial<Record<keyof ListingFormValues, string>> = {
  type: 'listing-type-LOST',
  title: 'listing-title',
  category: 'listing-category',
  description: 'listing-description',
  city: 'listing-city',
  approximate_location: 'listing-place',
  event_date: 'listing-date',
  photo: 'listing-photo',
  contact_value: 'listing-contact-value',
}

export function NewListingPage({ edit }: { edit?: EditTarget } = {}) {
  const { t } = useI18n()
  const { listings } = useApi()
  const navigate = useNavigate()
  const [values, setValues] = useState<ListingFormValues>(edit?.initial ?? EMPTY_LISTING_FORM)
  const [errors, setErrors] = useState<ListingFormErrors>({})
  const [submitError, setSubmitError] = useState<MessageKey | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const today = todayInKazakhstan()

  // Таңдалған фотоның алдын ала көрінісі; жадты босату үшін ескі URL revoke етіледі.
  useEffect(() => {
    if (!values.photo) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(values.photo)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [values.photo])

  const set = <K extends keyof ListingFormValues>(key: K, value: ListingFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    // Пайдаланушы өрісті өзгерте бастаса, оның қатесін бірден алып тастаймыз.
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev))
  }

  const text =
    (key: 'title' | 'description' | 'city' | 'approximate_location' | 'event_date' | 'contact_value') =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(key, event.target.value)

  // Фото таңдалғанда түрі мен өлшемін бірден тексереміз.
  const onPhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    set('photo', file)
    const error = validatePhoto(file)
    if (error) setErrors((prev) => ({ ...prev, photo: error }))
  }

  const removePhoto = () => {
    set('photo', null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const errorFor = (key: keyof ListingFormValues) => {
    const code = errors[key]
    return code ? t(code) : undefined
  }

  const ids = (key: keyof ListingFormValues, hint = false) => {
    const id = FIELD_IDS[key] ?? key
    return describedBy(
      { id, hintId: hint ? `${id}-hint` : undefined, errorId: `${id}-error` },
      Boolean(errors[key]),
    )
  }

  // Жіберу: тексеру → хабарландыру жасау → фото жүктеу → толық бетке өту.
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    setSubmitError(null)
    setAttempted(true)

    // Қате болса, форманың жоғарғы жағындағы қателер тізіміне фокус қоямыз.
    const found = validateListingForm(values, today)
    setErrors(found)
    if (Object.values(found).some(Boolean)) {
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }

    setSubmitting(true)
    try {
      // Өңдеуде PATCH, жаңа хабарландыруда POST; фото екеуінде де бөлек жүктеледі.
      const listing = edit
        ? await listings.update(edit.id, toListingUpdateInput(values))
        : await listings.create(toNewListingInput(values))
      // Фото жүктелмесе де, хабарландыру сақталды: толық бетте ескерту көрсетіледі.
      let photoFailed = false
      if (values.photo) {
        try {
          await listings.uploadPhoto(listing.id, values.photo)
        } catch {
          photoFailed = true
        }
      }
      const state: CreatedState = { created: true, photoFailed, updated: Boolean(edit) }
      navigate(`/listings/${listing.id}`, { state })
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      setSubmitError(
        status === 401
          ? 'form.error.unauthorized'
          : status === 403
            ? 'form.error.forbidden'
            : status === 404
              ? 'form.error.gone'
              : 'form.error.server',
      )
      setSubmitting(false)
    }
  }

  const errorList = FIELD_ORDER.filter((key) => errors[key])

  return (
    <>
      <PageHeader title={t(edit ? 'editListing.title' : 'newListing.title')} />

      <form className={styles.form} noValidate onSubmit={submit}>
        {attempted && errorList.length > 0 ? (
          <div ref={summaryRef} className={styles.summary} role="alert" tabIndex={-1}>
            <p>{t('form.errorsSummary')}</p>
            <ul>
              {errorList.map((key) => (
                <li key={key}>
                  <a href={`#${FIELD_IDS[key] ?? key}`}>{errorFor(key)}</a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <fieldset className={styles.typeGroup}>
          <legend className={styles.legend}>{t('form.type')}</legend>
          <div className={styles.typeOptions}>
            {LISTING_TYPES.map((type) => (
              <label key={type} className={styles.typeOption} data-tone={type === 'LOST' ? 'lost' : 'found'}>
                <input
                  id={`listing-type-${type}`}
                  type="radio"
                  name="type"
                  value={type}
                  checked={values.type === type}
                  onChange={() => set('type', type)}
                />
                <span className={styles.typeTitle}>{t(`type.${type}`)}</span>
                <span className={styles.typeHint}>
                  {t(type === 'LOST' ? 'form.typeLostHint' : 'form.typeFoundHint')}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className={styles.grid}>
          <FormField id="listing-title" label={t('form.title')} hint={t('form.titleHint')} error={errorFor('title')}>
            <input
              id="listing-title"
              name="title"
              value={values.title}
              maxLength={120}
              autoComplete="off"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={ids('title', true)}
              onChange={text('title')}
            />
          </FormField>

          <FormField id="listing-category" label={t('form.category')} error={errorFor('category')}>
            <select
              id="listing-category"
              name="category"
              value={values.category}
              aria-invalid={Boolean(errors.category)}
              aria-describedby={ids('category')}
              onChange={(event) => set('category', event.target.value as ListingFormValues['category'])}
            >
              <option value="">{t('form.chooseCategory')}</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {t(`category.${category}`)}
                </option>
              ))}
            </select>
          </FormField>

          {/* Түс міндетті емес, бірақ Smart Matching пен түс сүзгісі үшін пайдалы (ЗЖ 5, WBS 1.4.2). */}
          <FormField id="listing-color" label={t('form.color')} optionalLabel={t('form.optional')}>
            <select
              id="listing-color"
              name="color"
              value={values.color}
              onChange={(event) => set('color', event.target.value as ListingFormValues['color'])}
            >
              <option value="">{t('form.chooseColor')}</option>
              {COLORS.map((color) => (
                <option key={color} value={color}>
                  {t(`color.${color}`)}
                </option>
              ))}
            </select>
          </FormField>

          <div className={styles.wide}>
            <FormField
              id="listing-description"
              label={t('form.description')}
              hint={t('form.descriptionHint')}
              error={errorFor('description')}
            >
              <textarea
                id="listing-description"
                name="description"
                value={values.description}
                maxLength={2000}
                rows={5}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={ids('description', true)}
                onChange={text('description')}
              />
            </FormField>
          </div>

          <FormField id="listing-city" label={t('form.city')} error={errorFor('city')}>
            <input
              id="listing-city"
              name="city"
              value={values.city}
              maxLength={100}
              autoComplete="address-level2"
              aria-invalid={Boolean(errors.city)}
              aria-describedby={ids('city')}
              onChange={text('city')}
            />
          </FormField>

          <FormField
            id="listing-date"
            label={t('form.eventDate')}
            optionalLabel={t('form.optional')}
            error={errorFor('event_date')}
          >
            <input
              id="listing-date"
              name="event_date"
              type="date"
              max={today}
              value={values.event_date}
              aria-invalid={Boolean(errors.event_date)}
              aria-describedby={ids('event_date')}
              onChange={text('event_date')}
            />
          </FormField>

          <div className={styles.wide}>
            <FormField
              id="listing-place"
              label={t('form.place')}
              optionalLabel={t('form.optional')}
              hint={t('form.placeHint')}
              error={errorFor('approximate_location')}
            >
              <input
                id="listing-place"
                name="approximate_location"
                value={values.approximate_location}
                maxLength={200}
                autoComplete="off"
                aria-invalid={Boolean(errors.approximate_location)}
                aria-describedby={ids('approximate_location', true)}
                onChange={text('approximate_location')}
              />
            </FormField>
          </div>

          <div className={styles.wide}>
            <FormField
              id="listing-photo"
              label={t('form.photo')}
              optionalLabel={t('form.optional')}
              hint={edit?.hasPhoto ? `${t('form.photoHint')} ${t('form.photoKeep')}` : t('form.photoHint')}
              error={errorFor('photo')}
            >
              <div className={styles.photoRow}>
                {previewUrl && !errors.photo ? (
                  <img className={styles.preview} src={previewUrl} alt="" />
                ) : null}
                <div className={styles.photoControls}>
                  {/* Браузердің өз батырмасының мәтіні браузер тіліне байланысты ("Choose File"),
                      сондықтан input жасырылады да, аударылған label батырма ретінде жұмыс істейді. */}
                  <div className={styles.fileRow}>
                    <input
                      ref={fileRef}
                      id="listing-photo"
                      name="photo"
                      type="file"
                      accept={PHOTO_TYPES.join(',')}
                      className={styles.fileInput}
                      aria-invalid={Boolean(errors.photo)}
                      aria-describedby={ids('photo', true)}
                      onChange={onPhoto}
                    />
                    <label htmlFor="listing-photo" className={styles.fileButton} aria-hidden="true">
                      {t(values.photo ? 'form.photoChange' : 'form.photoChoose')}
                    </label>
                    <span className={styles.fileName}>{values.photo ? values.photo.name : t('form.photoNone')}</span>
                  </div>
                  {values.photo ? (
                    <button type="button" className={styles.linkButton} onClick={removePhoto}>
                      {t('form.photoRemove')}
                    </button>
                  ) : null}
                </div>
              </div>
            </FormField>
          </div>
        </div>

        {/* Байланыс тек анық келісіммен жарияланады (дербес деректерді қорғау). */}
        <fieldset className={styles.contact}>
          <legend className={styles.legend}>{t('form.contactSection')}</legend>
          <label className={styles.consent}>
            <input
              type="checkbox"
              name="contact_consent"
              checked={values.contact_consent}
              aria-describedby="listing-consent-note"
              onChange={(event) => {
                set('contact_consent', event.target.checked)
                if (!event.target.checked) setErrors((prev) => ({ ...prev, contact_value: undefined }))
              }}
            />
            <span>{t('form.consent')}</span>
          </label>

          {values.contact_consent ? (
            <>
              <p id="listing-consent-note" className={styles.warning}>
                {t('form.consentWarning')}
              </p>
              <div className={styles.contactGrid}>
                <FormField id="listing-contact-method" label={t('form.contactMethod')}>
                  <select
                    id="listing-contact-method"
                    name="contact_method"
                    value={values.contact_method}
                    onChange={(event) =>
                      set('contact_method', event.target.value as ListingFormValues['contact_method'])
                    }
                  >
                    {CONTACT_METHODS.map((method) => (
                      <option key={method} value={method}>
                        {t(`contact.${method}`)}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField
                  id="listing-contact-value"
                  label={t('form.contactValue')}
                  hint={t('form.contactValueHint')}
                  error={errorFor('contact_value')}
                >
                  <input
                    id="listing-contact-value"
                    name="contact_value"
                    value={values.contact_value}
                    maxLength={100}
                    autoComplete="off"
                    aria-invalid={Boolean(errors.contact_value)}
                    aria-describedby={ids('contact_value', true)}
                    onChange={text('contact_value')}
                  />
                </FormField>
              </div>
            </>
          ) : (
            <p id="listing-consent-note" className={styles.muted}>
              {t('form.noConsentNote')}
            </p>
          )}
        </fieldset>

        {submitError ? (
          <p className={styles.submitError} role="alert">
            {t(submitError)}
          </p>
        ) : null}

        <div className={styles.actions}>
          <button type="submit" className={styles.submit} disabled={submitting} aria-busy={submitting}>
            {edit
              ? t(submitting ? 'form.saving' : 'form.save')
              : t(submitting ? 'form.submitting' : 'form.submit')}
          </button>
        </div>
      </form>
    </>
  )
}
