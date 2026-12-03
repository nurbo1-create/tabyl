// НФТ-01 (#44): каталогқа жүктеме. 30 виртуалды пайдаланушы, 3 минут, p(95) < 800 мс.
//
//   k6 run tests/load/catalog.js
//   BASE_URL=http://localhost:8000 k6 run tests/load/catalog.js
//   # k6 орнатылмаса, Docker арқылы (Compose стегі іске қосулы болғанда):
//   docker run --rm -i --network host -e BASE_URL=http://localhost:8000 grafana/k6 run - < tests/load/catalog.js
//
// Тек GET сұраулары: каталог беті, сүзгілер, қалалар тізімі, бір хабарландыру.
// Логин жоқ, сондықтан кіру шегі (rate limit) әсер етпейді. Демо-деректермен іске қосыңыз.
import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE = __ENV.BASE_URL || 'http://localhost:8000'
const API = `${BASE}/api/v1`

export const options = {
  vus: 30,
  duration: '3m',
  thresholds: {
    http_req_duration: ['p(95)<800'],
    http_req_failed: ['rate<0.01'],
  },
}

const FILTERS = [
  '',
  '?type=LOST',
  '?type=FOUND&category=ELECTRONICS',
  '?color=BLACK',
  '?q=%D0%BA%D1%96%D0%BB%D1%82', // «кілт»
  '?sort=event_date&page=2',
]

export default function () {
  const filter = FILTERS[Math.floor(Math.random() * FILTERS.length)]
  const list = http.get(`${API}/listings${filter}`, { tags: { name: 'catalog' } })
  check(list, { 'catalog 200': (r) => r.status === 200 })

  http.get(`${API}/listings/cities`, { tags: { name: 'cities' } })

  const items = list.status === 200 ? list.json('items') : []
  if (items && items.length) {
    const one = items[Math.floor(Math.random() * items.length)]
    const details = http.get(`${API}/listings/${one.id}`, { tags: { name: 'details' } })
    check(details, { 'details 200': (r) => r.status === 200 })
  }
  sleep(1)
}
