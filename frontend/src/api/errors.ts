/** Error raised for any non-2xx answer or network failure. Never carries a stack trace to the UI. */
export class ApiError extends Error {
  readonly status: number
  readonly detail: string | null

  constructor(status: number, detail: string | null) {
    super(detail ?? `HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }

  get isNotFound() {
    return this.status === 404
  }

  get isNetwork() {
    return this.status === 0
  }
}

/**
 * FastAPI returns `detail` either as a string or as a list of validation
 * errors ({ loc, msg, type }). Turn both into one readable string.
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
