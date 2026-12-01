/*
 * MOCK ONLY — synthetic data for building the UI before the backend exists
 * (master plan 3.4 / 9.1 stage 3). It must never be presented as a working
 * backend and must be switched off in main builds and the final demo.
 * All names, places and contacts are invented; contacts use example values.
 */
import { ApiError } from './errors'
import type { ListingsApi } from './listings'
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from './types'
import type { Category, ContactMethod, ListingDetails, ListingType } from './types'

type Seed = [
  type: ListingType,
  category: Category,
  title: string,
  city: string,
  place: string | null,
  description: string,
  contact: [ContactMethod, string] | null,
]

const SEEDS: Seed[] = [
  ['LOST', 'DOCUMENTS', 'Студенттік билет жоғалды', 'Астана', 'Университет кітапханасы маңы', 'Көк мұқабадағы студенттік билет, ішінде жатақхана рұқсаты бар.', ['TELEGRAM', '@example_test_contact']],
  ['FOUND', 'KEYS', 'Найдены ключи с брелоком', 'Астана', 'Остановка «Университет»', 'Связка из трёх ключей с красным брелоком. Передам владельцу после описания брелока.', ['PHONE', '+7 700 000 00 00']],
  ['LOST', 'ELECTRONICS', 'Наушники в чёрном кейсе', 'Алматы', 'Автобус № 92', 'Беспроводные наушники в чёрном матовом кейсе, на кейсе небольшая царапина.', ['EMAIL', 'user@example.com']],
  ['FOUND', 'PETS', 'Ақ мысық табылды', 'Шымкент', 'Абай көшесінің ауласы', 'Ақ түсті, көк көзді мысық, мойнында қоңыр қарғыбау бар.', ['TELEGRAM', '@example_finder']],
  ['LOST', 'ACCESSORIES', 'Потерян серый рюкзак', 'Астана', 'Корпус 3, аудитория 210', 'Серый рюкзак с ноутбучным отделением, внутри тетради по алгебре.', null],
  ['FOUND', 'CLOTHING', 'Қара қолғап табылды', 'Қарағанды', 'Орталық саябақ кіреберісі', 'Бір жұп қара былғары қолғап, орындықта қалып қойған.', ['PHONE', '+7 700 000 00 01']],
  ['LOST', 'KEYS', 'Ключ от велозамка', 'Алматы', 'Парк возле общежития', 'Маленький ключ на синем шнурке.', ['TELEGRAM', '@example_test_contact']],
  ['FOUND', 'DOCUMENTS', 'Найдена зачётная книжка', 'Астана', 'Столовая главного корпуса', 'Зачётная книжка студента второго курса. Отдам при подтверждении ФИО.', ['EMAIL', 'finder@example.com']],
  ['LOST', 'ELECTRONICS', 'Телефон қабымен жоғалды', 'Астана', 'Такси, сол жағалау', 'Жасыл силикон қаптағы телефон, экранында сызат бар.', ['EMAIL', 'user@example.com']],
  ['FOUND', 'ACCESSORIES', 'Найдены очки в футляре', 'Шымкент', 'Читальный зал', 'Очки для чтения в коричневом футляре.', null],
  ['LOST', 'PETS', 'Пропал щенок корги', 'Алматы', 'Мкр. Самал', 'Рыжий щенок корги, отзывается на кличку Бублик.', ['PHONE', '+7 700 000 00 02']],
  ['FOUND', 'OTHER', 'Шахмат жиынтығы табылды', 'Астана', 'Спорт залы', 'Ағаш қораптағы шахмат жиынтығы, бір пешка жоқ.', ['TELEGRAM', '@example_finder']],
  ['LOST', 'CLOTHING', 'Синий шарф', 'Қарағанды', 'Остановка «Политех»', 'Длинный вязаный шарф тёмно-синего цвета.', null],
  ['FOUND', 'ELECTRONICS', 'Найдена флешка', 'Астана', 'Компьютерный класс 105', 'Белая флешка, на ней файлы курсовой. Опишите название папки.', ['EMAIL', 'finder@example.com']],
  ['LOST', 'DOCUMENTS', 'Жүргізуші куәлігі', 'Шымкент', 'Базар маңы', 'Пластик жүргізуші куәлігі, қоңыр әмиянның ішінде.', ['PHONE', '+7 700 000 00 03']],
  ['FOUND', 'KEYS', 'Ключ-карта от общежития', 'Алматы', 'Вход в спортзал', 'Белая ключ-карта без подписи.', ['TELEGRAM', '@example_test_contact']],
  ['LOST', 'ACCESSORIES', 'Күміс сағат', 'Астана', 'Бассейн киім ауыстыратын бөлмесі', 'Күміс түсті білезікті сағат, артында жазуы бар.', ['TELEGRAM', '@example_test_contact']],
  ['FOUND', 'CLOTHING', 'Найдена куртка', 'Астана', 'Гардероб актового зала', 'Чёрная зимняя куртка размера M, в кармане перчатки.', null],
  ['LOST', 'OTHER', 'Потерян зонт', 'Алматы', 'Кафе у главного входа', 'Складной зелёный зонт.', ['EMAIL', 'user@example.com']],
  ['FOUND', 'DOCUMENTS', 'Паспорт мұқабасы табылды', 'Қарағанды', 'Вокзал күту залы', 'Қызыл паспорт мұқабасы, ішінде құжат жоқ.', ['PHONE', '+7 700 000 00 04']],
  ['LOST', 'ELECTRONICS', 'Зарядное устройство для ноутбука', 'Астана', 'Аудитория 404', 'Чёрный блок питания 65 Вт с длинным кабелем.', null],
  ['FOUND', 'PETS', 'Найдена собака с ошейником', 'Астана', 'Набережная Есиля', 'Небольшая собака, зелёный ошейник без адресника.', ['PHONE', '+7 700 000 00 05']],
  ['LOST', 'KEYS', 'Көлік кілті', 'Шымкент', 'Сауда орталығы паркингі', 'Қара пультті көлік кілті, кішкене ойыншық ілінген.', ['TELEGRAM', '@example_test_contact']],
  ['FOUND', 'ACCESSORIES', 'Найден кошелёк', 'Алматы', 'Автобус № 12', 'Коричневый кошелёк, внутри только скидочные карты.', ['EMAIL', 'finder@example.com']],
  ['LOST', 'CLOTHING', 'Спорт аяқ киімі', 'Астана', 'Спорт кешені', 'Ақ спорт аяқ киімі сөмкеде, өлшемі 42.', null],
  ['FOUND', 'OTHER', 'Найдена тетрадь с конспектами', 'Астана', 'Коворкинг библиотеки', 'Тетрадь в клетку с конспектами по базам данных.', ['TELEGRAM', '@example_finder']],
]

const BASE_TIME = Date.parse('2026-11-30T12:00:00Z')
const HOUR = 3_600_000

function makeId(index: number) {
  return `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`
}

export const MOCK_LISTINGS: ListingDetails[] = SEEDS.map((seed, index) => {
  const [type, category, title, city, place, description, contact] = seed
  const created = new Date(BASE_TIME - index * 7 * HOUR).toISOString()
  return {
    id: makeId(index),
    type,
    category,
    title,
    city,
    status: index === 4 || index === 18 ? 'RETURNED' : 'ACTIVE',
    photo_url: null,
    created_at: created,
    updated_at: created,
    description,
    approximate_location: place,
    event_date: created.slice(0, 10),
    contact_method: contact ? contact[0] : null,
    contact_value: contact ? contact[1] : null,
  }
})

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })

export function createMockListingsApi(
  seed: ListingDetails[] = MOCK_LISTINGS,
  latencyMs = 250,
): ListingsApi {
  // Each api instance keeps its own copy, so created listings live only in this tab.
  const data = seed.map((item) => ({ ...item }))
  return {
    async list(query, signal) {
      await wait(latencyMs, signal)
      const page = Math.max(1, Math.trunc(query.page ?? 1))
      const pageSize = Math.min(50, Math.max(1, Math.trunc(query.page_size ?? 20)))
      const needle = query.q?.trim().toLocaleLowerCase()

      const matches = data
        .filter((item) => item.status === 'ACTIVE')
        .filter((item) => !query.type || item.type === query.type)
        .filter((item) => !query.category || item.category === query.category)
        .filter((item) => !query.city || item.city.toLocaleLowerCase() === query.city.toLocaleLowerCase())
        .filter(
          (item) =>
            !needle ||
            item.title.toLocaleLowerCase().includes(needle) ||
            item.description.toLocaleLowerCase().includes(needle),
        )
        .sort((a, b) => b.created_at.localeCompare(a.created_at))

      const items = matches
        .slice((page - 1) * pageSize, page * pageSize)
        .map(({ id, type, title, category, city, status, photo_url, created_at }) => ({
          id,
          type,
          title,
          category,
          city,
          status,
          photo_url,
          created_at,
        }))

      return { items, total: matches.length, page, page_size: pageSize }
    },

    async get(id, signal) {
      await wait(latencyMs, signal)
      const item = data.find((listing) => listing.id === id && listing.status === 'ACTIVE')
      if (!item) throw new ApiError(404, 'Listing not found')
      return { ...item }
    },

    async create(input) {
      await wait(latencyMs)
      const now = new Date().toISOString()
      const listing: ListingDetails = {
        id: crypto.randomUUID(),
        type: input.type,
        title: input.title,
        category: input.category,
        description: input.description,
        city: input.city,
        approximate_location: input.approximate_location ?? null,
        event_date: input.event_date ?? null,
        contact_method: input.contact_consent ? (input.contact_method ?? null) : null,
        contact_value: input.contact_consent ? (input.contact_value ?? null) : null,
        status: 'ACTIVE',
        photo_url: null,
        created_at: now,
        updated_at: now,
      }
      data.unshift(listing)
      return { ...listing }
    },

    async uploadPhoto(id, file) {
      await wait(latencyMs)
      const item = data.find((listing) => listing.id === id)
      if (!item) throw new ApiError(404, 'Listing not found')
      if (file.size > PHOTO_MAX_BYTES) throw new ApiError(413, 'Image is larger than 5 MiB')
      if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) {
        throw new ApiError(415, 'Unsupported image type')
      }
      item.photo_url = URL.createObjectURL(file)
      item.updated_at = new Date().toISOString()
      return { ...item }
    },
  }
}
