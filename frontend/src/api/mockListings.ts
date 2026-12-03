/*
 * ТЕК MOCK: backend дайын болғанға дейін интерфейсті жасауға арналған синтетикалық деректер
 * (мастер-жоспар 3.4 / 9.1, 3-кезең). Оны жұмыс істейтін backend ретінде көрсетуге болмайды;
 * негізгі жинақта және түпкілікті демода ол өшірулі.
 * Барлық атаулар, орындар және байланыстар ойдан шығарылған (example мәндері).
 */
import { ApiError } from './errors'
import type { ListingsApi } from './listings'
import type { MockSession } from './mockSession'
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from './types'
import type {
  Category,
  Color,
  ContactMethod,
  ListingDetails,
  ListingMatch,
  ListingSummary,
  ListingType,
  MatchReason,
} from './types'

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

// Әр бастапқы жазбаның түсі (SEEDS ретімен).
const SEED_COLORS: Color[] = [
  'BLUE', 'RED', 'BLACK', 'WHITE', 'GRAY', 'BLACK', 'BLUE', 'BLUE', 'GREEN', 'BROWN', 'YELLOW', 'BROWN',
  'BLUE', 'WHITE', 'BROWN', 'WHITE', 'GRAY', 'BLACK', 'GREEN', 'RED', 'BLACK', 'GREEN', 'BLACK', 'BROWN',
  'WHITE', 'OTHER',
]

const BASE_TIME = Date.parse('2026-11-30T12:00:00Z')
const HOUR = 3_600_000

function makeId(index: number) {
  return `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`
}

/** Демо пайдаланушыға тиесілі бастапқы хабарландырулар: «Менің хабарландыруларым» бос болмауы үшін. */
const DEMO_OWNED = new Set([0, 4, 8, 13])

/** Сақталған хабарландыру және оның авторы. `owner_id` mock-тан сыртқа шықпайды. */
export interface MockRecord extends ListingDetails {
  owner_id: string
}

export function createMockRecords(demoUserId: string): MockRecord[] {
  return SEEDS.map((seed, index) => {
    const [type, category, title, city, place, description, contact] = seed
    const created = new Date(BASE_TIME - index * 7 * HOUR).toISOString()
    return {
      id: makeId(index),
      type,
      category,
      color: SEED_COLORS[index] ?? null,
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
      owner_id: DEMO_OWNED.has(index) ? demoUserId : `seed-author-${index}`,
    }
  })
}

export const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })

const details = ({ owner_id: _owner, ...listing }: MockRecord): ListingDetails => ({ ...listing })

const summary = ({
  id,
  type,
  title,
  category,
  color,
  city,
  event_date,
  status,
  photo_url,
  created_at,
}: MockRecord): ListingSummary => ({
  id,
  type,
  title,
  category,
  color,
  city,
  event_date,
  status,
  photo_url,
  created_at,
})

const titleWords = (text: string) =>
  new Set(
    text
      .toLocaleLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length >= 4),
  )

/** Backend-тегі ережелер (services/matching.py): 40 + 20 + 15 + 15 + 10. */
export function scoreMatch(a: ListingSummary, b: ListingSummary): ListingMatch | null {
  if (a.type === b.type) return null
  const reasons: MatchReason[] = []
  if (a.category === b.category) reasons.push('category')
  if (a.color && a.color === b.color) reasons.push('color')
  if (a.city.trim().toLocaleLowerCase() === b.city.trim().toLocaleLowerCase()) reasons.push('city')
  if (a.event_date && b.event_date) {
    const days = Math.abs(Date.parse(a.event_date) - Date.parse(b.event_date)) / 86_400_000
    if (days <= 7) reasons.push('date')
  }
  const words = titleWords(a.title)
  if ([...titleWords(b.title)].some((word) => words.has(word))) reasons.push('words')
  const points = { category: 40, color: 20, city: 15, date: 15, words: 10 }
  const score = reasons.reduce((sum, reason) => sum + points[reason], 0)
  return score >= 50 ? { listing: b, score, reasons } : null
}

function paginate(items: MockRecord[], page?: number, pageSize?: number, sort?: string) {
  const current = Math.max(1, Math.trunc(page ?? 1))
  const size = Math.min(50, Math.max(1, Math.trunc(pageSize ?? 20)))
  const sorted = [...items].sort((a, b) => b.created_at.localeCompare(a.created_at))
  if (sort === 'event_date') {
    sorted.sort((a, b) => (b.event_date ?? '').localeCompare(a.event_date ?? ''))
  }
  return {
    items: sorted.slice((current - 1) * size, current * size).map(summary),
    total: sorted.length,
    page: current,
    page_size: size,
  }
}

/**
 * Жадтағы хабарландырулар backend-і. Келісімшарттың рұқсат ережелерін сақтайды:
 * create/mine/status үшін сессия керек, хабарландыруды тек автор өзгерте алады,
 * ал RETURNED хабарландыруларды тек авторы көреді.
 */
export function createMockListingsApi(records: MockRecord[], session: MockSession, latencyMs = 250): ListingsApi {
  // Әр API данасының өз көшірмесі бар, сондықтан жасалған хабарландырулар тек осы қойындыда тұрады.
  const data = records.map((item) => ({ ...item }))

  const requireUser = () => {
    const userId = session.userId
    if (!userId) throw new ApiError(401, 'Not authenticated')
    return userId
  }

  const findOwned = (id: string) => {
    const userId = requireUser()
    const item = data.find((listing) => listing.id === id)
    if (!item) throw new ApiError(404, 'Listing not found')
    if (item.owner_id !== userId) throw new ApiError(403, 'Only the author can change this listing')
    return item
  }

  return {
    async list(query, signal) {
      await wait(latencyMs, signal)
      const needle = query.q?.trim().toLocaleLowerCase()
      const matches = data
        .filter((item) => item.status === 'ACTIVE')
        .filter((item) => !query.type || item.type === query.type)
        .filter((item) => !query.category || item.category === query.category)
        .filter((item) => !query.color || item.color === query.color)
        .filter((item) => !query.city || item.city.toLocaleLowerCase() === query.city.toLocaleLowerCase())
        .filter((item) => !query.date_from || (item.event_date ?? '') >= query.date_from)
        .filter((item) => !query.date_to || (!!item.event_date && item.event_date <= query.date_to))
        .filter(
          (item) =>
            !needle ||
            item.title.toLocaleLowerCase().includes(needle) ||
            item.description.toLocaleLowerCase().includes(needle) ||
            (item.approximate_location ?? '').toLocaleLowerCase().includes(needle),
        )
      return paginate(matches, query.page, query.page_size, query.sort)
    },

    async get(id, signal) {
      await wait(latencyMs, signal)
      const item = data.find(
        (listing) =>
          listing.id === id && (listing.status === 'ACTIVE' || listing.owner_id === session.userId),
      )
      if (!item) throw new ApiError(404, 'Listing not found')
      // R-D01: like the real backend, guests never receive the contact.
      const full = details(item)
      return session.userId ? full : { ...full, contact_method: null, contact_value: null }
    },

    async create(input) {
      await wait(latencyMs)
      const userId = requireUser()
      const now = new Date().toISOString()
      const listing: MockRecord = {
        id: crypto.randomUUID(),
        type: input.type,
        title: input.title,
        category: input.category,
        color: input.color ?? null,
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
        owner_id: userId,
      }
      data.unshift(listing)
      return details(listing)
    },

    async uploadPhoto(id, file) {
      await wait(latencyMs)
      const item = findOwned(id)
      if (file.size > PHOTO_MAX_BYTES) throw new ApiError(413, 'Image is larger than 5 MiB')
      if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) {
        throw new ApiError(415, 'Unsupported image type')
      }
      item.photo_url = URL.createObjectURL(file)
      item.updated_at = new Date().toISOString()
      return details(item)
    },

    async mine(query, signal) {
      await wait(latencyMs, signal)
      const userId = requireUser()
      return paginate(
        data.filter((item) => item.owner_id === userId),
        query.page,
        query.page_size,
      )
    },

    async update(id, input) {
      await wait(latencyMs)
      const item = findOwned(id)
      const next = { ...item, ...input } as typeof item
      if (input.contact_consent === false) {
        next.contact_method = null
        next.contact_value = null
      }
      Object.assign(item, next, { updated_at: new Date().toISOString() })
      return details(item)
    },

    async remove(id) {
      await wait(latencyMs)
      const item = findOwned(id)
      // Жұмсақ жою: шын сервер жолды сақтайды, бірақ ешбір тізімде көрсетпейді.
      data.splice(data.indexOf(item), 1)
    },

    async markReturned(id) {
      await wait(latencyMs)
      const item = findOwned(id)
      // Идемпотентті: қайтарылған хабарландыруды қайта белгілеу ештеңе өзгертпейді.
      if (item.status !== 'RETURNED') {
        item.status = 'RETURNED'
        item.updated_at = new Date().toISOString()
      }
      return details(item)
    },

    async cities(signal) {
      await wait(latencyMs, signal)
      const names = new Set(data.filter((item) => item.status === 'ACTIVE').map((item) => item.city))
      return [...names].sort((a, b) => a.localeCompare(b))
    },

    async matches(id, signal) {
      await wait(latencyMs, signal)
      const item = data.find(
        (listing) =>
          listing.id === id && (listing.status === 'ACTIVE' || listing.owner_id === session.userId),
      )
      if (!item) throw new ApiError(404, 'Listing not found')
      return data
        .filter((other) => other.status === 'ACTIVE' && other.owner_id !== item.owner_id)
        .map((other) => scoreMatch(summary(item), summary(other)))
        .filter((match): match is ListingMatch => match !== null)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
    },
  }
}

/** Бастапқы деректердің жария көрінісі, тесттер үшін. */
export const MOCK_LISTINGS: ListingDetails[] = createMockRecords('mock-owner').map(details)
