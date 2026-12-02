import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../src/api/errors'
import type { ListingDetails, NewListingInput } from '../src/api/types'
import {
  EMPTY_LISTING_FORM,
  toNewListingInput,
  todayInKazakhstan,
  validateListingForm,
} from '../src/features/listings/listingForm'
import { fakeListingsApi, renderApp, TEST_USER } from './renderApp'

function created(input: NewListingInput): ListingDetails {
  return {
    id: 'new-1',
    status: 'ACTIVE',
    photo_url: null,
    created_at: '2026-12-01T09:00:00Z',
    updated_at: '2026-12-01T09:00:00Z',
    approximate_location: input.approximate_location ?? null,
    event_date: input.event_date ?? null,
    contact_method: input.contact_consent ? (input.contact_method ?? null) : null,
    contact_value: input.contact_consent ? (input.contact_value ?? null) : null,
    ...input,
    color: input.color ?? null,
  }
}

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('radio', { name: /Найдено/ }))
  await user.type(screen.getByRole('textbox', { name: 'Название' }), 'Найдены ключи')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Категория' }), 'KEYS')
  await user.type(screen.getByRole('textbox', { name: 'Описание' }), 'Связка из трёх ключей у остановки.')
  await user.type(screen.getByRole('textbox', { name: 'Город' }), 'Астана')
}

describe('new listing form', () => {
  it('lists every missing field and focuses the summary instead of sending', async () => {
    const create = vi.fn()
    const user = userEvent.setup()
    renderApp('/listings/new', 'ru', { user: TEST_USER, listings: fakeListingsApi({ create }) })

    await user.click(screen.getByRole('button', { name: 'Опубликовать' }))

    const summary = await screen.findByRole('alert')
    expect(summary).toHaveTextContent('Проверьте форму')
    await waitFor(() => expect(summary).toHaveFocus())
    expect(screen.getByRole('textbox', { name: 'Название' })).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('combobox', { name: 'Категория' })).toHaveAttribute('aria-invalid', 'true')
    expect(create).not.toHaveBeenCalled()
  })

  it('creates the listing without contact data when consent is not given, then opens it', async () => {
    const create = vi.fn((input: NewListingInput) => Promise.resolve(created(input)))
    const get = vi.fn((id: string) => Promise.resolve({ ...created(create.mock.calls[0]![0]), id }))
    const user = userEvent.setup()
    const { router } = renderApp('/listings/new', 'ru', { user: TEST_USER, listings: fakeListingsApi({ create, get }) })

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/listings/new-1'))
    expect(create).toHaveBeenCalledWith({
      type: 'FOUND',
      title: 'Найдены ключи',
      category: 'KEYS',
      description: 'Связка из трёх ключей у остановки.',
      city: 'Астана',
      contact_consent: false,
    })
    expect(await screen.findByText('Объявление опубликовано.')).toBeInTheDocument()
  })

  it('shows the visibility warning and sends the contact only with consent', async () => {
    const create = vi.fn((input: NewListingInput) => Promise.resolve(created(input)))
    const user = userEvent.setup()
    renderApp('/listings/new', 'ru', { user: TEST_USER,
      listings: fakeListingsApi({ create, get: vi.fn().mockReturnValue(new Promise(() => {})) }),
    })

    await fillRequired(user)
    await user.click(screen.getByRole('checkbox', { name: /Согласен показать мой контакт/ }))
    expect(screen.getByText(/Этот контакт увидит любой/)).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'Контакт' }), 'not a username!')
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Контакт не подходит под выбранный способ связи.')
    expect(create).not.toHaveBeenCalled()

    await user.clear(screen.getByRole('textbox', { name: 'Контакт' }))
    await user.type(screen.getByRole('textbox', { name: 'Контакт' }), '@example_test_contact')
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }))

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create.mock.calls[0]![0]).toMatchObject({
      contact_consent: true,
      contact_method: 'TELEGRAM',
      contact_value: '@example_test_contact',
    })
  })

  it('rejects a photo of the wrong type or over 5 MB before sending', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderApp('/listings/new', 'ru', { user: TEST_USER, listings: fakeListingsApi() })
    const input = screen.getByLabelText(/Фото/) as HTMLInputElement

    await user.upload(input, new File(['x'], 'doc.pdf', { type: 'application/pdf' }))
    expect(await screen.findByText('Можно загрузить только JPEG, PNG или WebP.')).toBeInTheDocument()

    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.jpg', { type: 'image/jpeg' })
    await user.upload(input, big)
    expect(await screen.findByText('Фото должно быть не больше 5 МБ.')).toBeInTheDocument()
  })

  it('uploads the photo after creating and reports a photo failure without losing the listing', async () => {
    const create = vi.fn((input: NewListingInput) => Promise.resolve(created(input)))
    const uploadPhoto = vi.fn().mockRejectedValue(new ApiError(500, null))
    const user = userEvent.setup()
    const { router } = renderApp('/listings/new', 'ru', { user: TEST_USER,
      listings: fakeListingsApi({
        create,
        uploadPhoto,
        get: vi.fn((id: string) => Promise.resolve({ ...created(create.mock.calls[0]![0]), id })),
      }),
    })

    await fillRequired(user)
    const photo = new File(['img'], 'keys.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText(/Фото/), photo)
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/listings/new-1'))
    expect(uploadPhoto).toHaveBeenCalledWith('new-1', photo)
    expect(await screen.findByText(/фото не загрузилось/)).toBeInTheDocument()
  })

  it('asks to log in when the API answers 401 and keeps the form', async () => {
    const create = vi.fn().mockRejectedValue(new ApiError(401, 'Not authenticated'))
    const user = userEvent.setup()
    renderApp('/listings/new', 'ru', { user: TEST_USER, listings: fakeListingsApi({ create }) })

    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: 'Опубликовать' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Чтобы подать объявление, войдите в аккаунт.')
    expect(screen.getByRole('textbox', { name: 'Название' })).toHaveValue('Найдены ключи')
    expect(screen.getByRole('button', { name: 'Опубликовать' })).toBeEnabled()
  })
})

describe('listing form rules', () => {
  const valid = {
    ...EMPTY_LISTING_FORM,
    title: 'Ключи',
    category: 'KEYS' as const,
    description: 'Связка ключей у остановки',
    city: 'Астана',
  }

  it('accepts a minimal valid form and trims the body', () => {
    expect(validateListingForm(valid, '2026-12-01')).toEqual({})
    expect(toNewListingInput({ ...valid, title: '  Ключи  ', approximate_location: '  ' })).toEqual({
      type: 'LOST',
      title: 'Ключи',
      category: 'KEYS',
      description: 'Связка ключей у остановки',
      city: 'Астана',
      contact_consent: false,
    })
  })

  it('enforces the contract lengths and no future dates', () => {
    const errors = validateListingForm(
      {
        ...valid,
        title: 'ab',
        description: 'short',
        city: 'A',
        approximate_location: 'x'.repeat(201),
        event_date: '2026-12-02',
      },
      '2026-12-01',
    )
    expect(errors).toEqual({
      title: 'form.error.titleLength',
      description: 'form.error.descriptionLength',
      city: 'form.error.cityLength',
      approximate_location: 'form.error.placeLength',
      event_date: 'form.error.futureDate',
    })
  })

  it('never sends contact fields without consent', () => {
    const input = toNewListingInput({ ...valid, contact_value: '@someone_here', contact_consent: false })
    expect(input).not.toHaveProperty('contact_value')
    expect(input).not.toHaveProperty('contact_method')
  })

  it('computes today in Kazakhstan time', () => {
    expect(todayInKazakhstan(Date.parse('2026-11-30T20:00:00Z'))).toBe('2026-12-01')
  })

  it('shows a translated file button and the chosen file name', async () => {
    const user = userEvent.setup()
    renderApp('/listings/new', 'kk', { user: TEST_USER, listings: fakeListingsApi() })
    expect(screen.getByText('Фото таңдау')).toBeInTheDocument()
    expect(screen.getByText('Файл таңдалмаған')).toBeInTheDocument()

    await user.upload(screen.getByLabelText(/Фото/), new File(['x'], 'keys.png', { type: 'image/png' }))
    expect(screen.getByText('keys.png')).toBeInTheDocument()
    expect(screen.getByText('Басқа фото таңдау')).toBeInTheDocument()
  })
})
