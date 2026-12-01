// API қателерінің бір түрі және FastAPI қате мәтінін оқу.

/** Кез келген 2xx емес жауап немесе желі қатесі. Интерфейске stack trace ешқашан шықпайды. */
export class ApiError extends Error {
  readonly status: number
  readonly detail: string | null

  constructor(status: number, detail: string | null) {
    super(detail ?? `HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }

  /** 404: жазба табылмады. */
  get isNotFound() {
    return this.status === 404
  }

  /** 0: серверге жету мүмкін болмады (желі жоқ немесе сервер өшірулі). */
  get isNetwork() {
    return this.status === 0
  }
}

/**
 * FastAPI `detail` өрісін не жол ретінде, не валидация қателерінің тізімі ретінде
 * ({ loc, msg, type }) қайтарады. Екеуін де бір оқылатын жолға айналдырамыз.
 */
export function extractDetail(body: unknown): string | null {
  if (!body || typeof body !== 'object' || !('detail' in body)) return null
  const { detail } = body as { detail: unknown }
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) =>
        item && typeof item === 'object' && 'msg' in item ? String((item as { msg: unknown }).msg) : null,
      )
      .filter((msg): msg is string => Boolean(msg))
    return messages.length ? messages.join('; ') : null
  }
  return null
}
