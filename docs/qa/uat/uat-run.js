// UAT-01…08 run against the local Tabyl stack (vite :5173 -> uvicorn :8000, demo data).
// Usage: node docs/qa/uat/uat-run.js <screenshots dir> <photo.png> <file over 5 MB>
// Needs Playwright (npm i -g playwright) and a fresh demo catalog (docker compose down -v && up).
const { chromium } = require('playwright')
const fs = require('fs')

const BASE = 'http://localhost:5173'
const [, , SHOTS, PHOTO, BIG] = process.argv
const results = []
const log = (id, status, note) => {
  results.push({ id, status, note, at: new Date().toISOString() })
  console.log(id, status, note)
}

async function login(page, email, password) {
  await page.goto(`${BASE}/login`)
  await page.getByLabel('Электрондық пошта').fill(email)
  await page.getByLabel('Құпиясөз').fill(password)
  await page.getByRole('button', { name: 'Кіру' }).last().click()
}

async function api(page, method, path, body) {
  return page.evaluate(
    async ({ method, path, body }) => {
      const csrf = document.cookie.split('; ').find((c) => c.startsWith('tabyl_csrf='))?.split('=')[1]
      const r = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      })
      return { status: r.status, json: await r.json().catch(() => null) }
    },
    { method, path, body },
  )
}

async function step(id, fn) {
  try {
    await fn()
  } catch (e) {
    log(id, 'FAIL', String(e.message).split('\n')[0])
  }
}

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'kk-KZ' })
  const page = await ctx.newPage()
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })

  await step('UAT-01', async () => {
    await login(page, 'demo1@example.com', 'wrong-password-1')
    await page.getByText('Электрондық пошта немесе құпиясөз қате.').waitFor({ timeout: 5000 })
    await shot('uat-01a-wrong-password')
    const wrongStayed = page.url().includes('/login')
    await login(page, 'demo1@example.com', 'Demo12345!')
    await page.getByRole('button', { name: 'Шығу' }).waitFor({ timeout: 5000 })
    await page.goto(`${BASE}/my-listings`)
    await page.getByRole('heading', { name: 'Менің хабарландыруларым' }).waitFor()
    await shot('uat-01b-signed-in')
    log('UAT-01', wrongStayed ? 'PASS' : 'FAIL', 'Қате пароль: «Электрондық пошта немесе құпиясөз қате.», кіру жоқ. Дұрыс пароль: «Менің хабарландыруларым» ашылды.')
  })

  let lostId
  await step('UAT-02', async () => {
    await page.goto(`${BASE}/listings/new`)
    const t0 = Date.now()
    await page.getByRole('button', { name: 'Жариялау' }).click()
    const errors = await page.getByText('Бұл өрісті толтырыңыз.').count()
    await shot('uat-02a-required-fields')
    const stillNew = page.url().includes('/listings/new')
    await page.locator('input[name=type][value=LOST]').check()
    await page.locator('input[name=title]').fill('UAT: қара әмиян жоғалды')
    await page.locator('select[name=category]').selectOption('ACCESSORIES')
    await page.locator('select[name=color]').selectOption('BLACK')
    await page.locator('textarea[name=description]').fill('UAT тексеруі: былғары қара әмиян, ішінде жеке деректер жоқ.')
    await page.locator('input[name=city]').fill('Астана')
    await page.locator('input[name=event_date]').fill('2026-12-01')
    await page.getByRole('button', { name: 'Жариялау' }).click()
    await page.waitForURL(/\/listings\/[0-9a-f-]{36}/, { timeout: 10000 })
    lostId = page.url().split('/').pop().split('?')[0]
    await page.getByText('Хабарландыру жарияланды.').waitFor()
    await shot('uat-02b-published')
    log('UAT-02', errors > 0 && stillNew ? 'PASS' : 'FAIL',
      `Бос форма жіберілмеді (${errors} өріс қатесі). Толтырылған форма жарияланды, ID ${lostId}. Автоматтандырылған толтыру ${(Date.now() - t0) / 1000} с (адамның уақыты емес, М-2 өлшенбеген).`)
  })

  let foundId
  await step('UAT-03', async () => {
    await page.goto(`${BASE}/listings/new`)
    await page.locator('input[name=type][value=FOUND]').check()
    await page.locator('input[name=title]').fill('UAT: көк қолшатыр табылды')
    await page.locator('select[name=category]').selectOption('OTHER')
    await page.locator('select[name=color]').selectOption('BLUE')
    await page.locator('textarea[name=description]').fill('UAT тексеруі: көк түсті қолшатыр, аялдамада қалған.')
    await page.locator('input[name=city]').fill('Алматы')
    await page.locator('input[name=event_date]').fill('2026-12-02')
    await page.getByRole('button', { name: 'Жариялау' }).click()
    await page.waitForURL(/\/listings\/[0-9a-f-]{36}/, { timeout: 10000 })
    foundId = page.url().split('/').pop().split('?')[0]
    await page.goto(`${BASE}/`)
    await page.getByText('UAT: көк қолшатыр табылды').first().waitFor({ timeout: 5000 })
    await shot('uat-03-found-in-catalog')
    log('UAT-03', 'PASS', '«Табылды» жарияланды және каталогтың бірінші бетінде бірден көрінді.')
  })

  await step('UAT-04', async () => {
    await page.goto(`${BASE}/listings/new`)
    await page.locator('input[name=photo]').setInputFiles(BIG)
    await page.getByText('Фото 5 МБ-тан аспауы керек.').waitFor({ timeout: 5000 })
    await shot('uat-04a-photo-too-big')
    await page.locator('input[name=type][value=LOST]').check()
    await page.locator('input[name=title]').fill('UAT: фотосы бар кілт')
    await page.locator('select[name=category]').selectOption('KEYS')
    await page.locator('select[name=color]').selectOption('GRAY')
    await page.locator('textarea[name=description]').fill('UAT тексеруі: үш кілт, сұр брелок.')
    await page.locator('input[name=city]').fill('Қарағанды')
    await page.locator('input[name=event_date]').fill('2026-12-02')
    await page.locator('input[name=photo]').setInputFiles(PHOTO)
    await page.getByRole('button', { name: 'Жариялау' }).click()
    await page.waitForURL(/\/listings\/[0-9a-f-]{36}/, { timeout: 10000 })
    const img = page.locator('img[src^="/media/"]').first()
    await img.waitFor({ timeout: 5000 })
    const ok = await img.evaluate((el) => el.complete && el.naturalWidth > 0)
    await shot('uat-04b-photo-shown')
    log('UAT-04', ok ? 'PASS' : 'FAIL', `6 МБ файл: «Фото 5 МБ-тан аспауы керек.». PNG фото жүктелді және бетте көрінді (naturalWidth > 0: ${ok}).`)
  })

  await step('UAT-05', async () => {
    const run = async (from, to, name) => {
      await page.goto(`${BASE}/?type=LOST`)
      await page.locator('#filter-city').selectOption('Астана')
      await page.locator('label[title="Қара"]').click()
      await page.waitForTimeout(400)
      await page.locator('#filter-date-from').fill(from)
      await page.locator('#filter-date-to').fill(to)
      await page.waitForTimeout(800)
      const cards = await page.locator('main a[href^="/listings/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')))].filter((h) => /[0-9a-f-]{36}$/.test(h)))
      const counter = await page.getByText(/Хабарландырулар: \d+/).textContent().catch(() => 'Хабарландырулар: 0')
      await shot(name)
      return { cards: cards.length, counter, url: page.url() }
    }
    const nov = await run('2026-11-01', '2026-11-30', 'uat-05a-november')
    const wide = await run('2026-10-01', '2026-12-03', 'uat-05b-oct-dec')
    const check = await api(page, 'GET', `/api/v1/listings?type=LOST&city=${encodeURIComponent('Астана')}&color=BLACK&date_from=2026-10-01&date_to=2026-12-03&limit=50`)
    const allMatch = check.json.items.every((i) => i.type === 'LOST' && i.city === 'Астана' && i.color === 'BLACK' && i.event_date >= '2026-10-01')
    await page.getByRole('button', { name: 'Сүзгілерді тазалау' }).click()
    await page.waitForTimeout(500)
    const cleared = !/city=|color=|date_from=/.test(page.url())
    await shot('uat-05c-reset')
    const counterNum = Number((wide.counter.match(/\d+/) || ['0'])[0])
    log('UAT-05', allMatch && cleared && counterNum === wide.cards ? 'PASS' : 'FAIL',
      `Қараша: ${nov.cards} карточка (${nov.counter}). Қазан–желтоқсан: ${wide.cards} карточка, санауыш «${wide.counter}», бәрі LOST/Астана/қара: ${allMatch}. «Сүзгілерді тазалау» сүзгілерді алды: ${cleared}.`)
  })

  await step('UAT-06', async () => {
    const mine = await api(page, 'GET', '/api/v1/listings/mine')
    const items = mine.json.items ?? mine.json
    let best
    for (const l of items.filter((i) => i.type === 'LOST' && i.status === 'ACTIVE' && !i.title.startsWith('UAT'))) {
      const m = await api(page, 'GET', `/api/v1/listings/${l.id}/matches`)
      const top = (m.json.items ?? m.json)[0]
      if (top && (!best || top.score > best.top.score)) best = { l, top }
    }
    await page.goto(`${BASE}/listings/${best.l.id}`)
    await page.getByRole('heading', { name: 'Ұқсас хабарландырулар' }).waitFor()
    await page.getByRole('heading', { name: 'Ұқсас хабарландырулар' }).scrollIntoViewIfNeeded()
    const first = await page.locator('section:has(h2:text("Ұқсас хабарландырулар")) li').first().innerText()
    await shot('uat-06-matches')
    log('UAT-06', 'PASS', `demo1 «${best.l.title}»: бірінші ұсыныс «${best.top.listing?.title ?? best.top.title}», ${best.top.score}%, себептері: ${(best.top.reasons || []).join(', ')}. Бетте бірінші: ${first.replace(/\s+/g, ' ').slice(0, 120)}`)
  })

  await step('UAT-07', async () => {
    await page.goto(`${BASE}/my-listings`)
    const row = page.locator('li', { hasText: 'UAT: көк қолшатыр табылды' })
    await row.getByRole('button', { name: 'Қайтарылды деп белгілеу' }).click()
    await page.getByRole('button', { name: 'Иә, қайтарылды' }).click()
    await page.getByText('иесіне қайтарылды деп белгіленді').waitFor({ timeout: 5000 })
    await shot('uat-07a-returned')
    const cat = await api(page, 'GET', `/api/v1/listings?q=${encodeURIComponent('қолшатыр')}&limit=50`)
    const gone = !cat.json.items.some((i) => i.id === foundId)
    await page.goto(`${BASE}/?q=${encodeURIComponent('UAT: көк қолшатыр')}`)
    await page.waitForTimeout(800)
    await shot('uat-07b-not-in-catalog')
    log('UAT-07', gone ? 'PASS' : 'FAIL', `Белгіленді; каталогта жоқ: ${gone}. Хабарлама жіберу тексерілмеді (CR-001).`)
  })

  await step('UAT-08', async () => {
    await page.getByRole('button', { name: 'Шығу' }).click()
    await page.waitForTimeout(500)
    await login(page, 'demo2@example.com', 'Demo12345!')
    await page.getByRole('button', { name: 'Шығу' }).waitFor({ timeout: 5000 })
    await page.goto(`${BASE}/listings/${lostId}`)
    const editButtons = await page.getByRole('button', { name: /Қайтарылды|Өңдеу|Жою/ }).count()
    await shot('uat-08-foreign-listing')
    const r = await api(page, 'PATCH', `/api/v1/listings/${lostId}/status`, { status: 'RETURNED' })
    log('UAT-08', editButtons === 0 && r.status === 403 ? 'PASS' : 'FAIL',
      `demo2 demo1-дің хабарландыруында басқару батырмасын көрмейді (${editButtons}). API арқылы күйін өзгерту: HTTP ${r.status}. Мәтінді өңдеу (#40) әлі main-де жоқ. Модератор тексерілмеді (CR-001).`)
  })

  fs.writeFileSync(`${SHOTS}/../uat-results.json`, JSON.stringify(results, null, 2))
  await browser.close()
})()
