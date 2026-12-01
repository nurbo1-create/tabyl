import type { ContactMethod } from '../../api/types'

/**
 * Builds a link for a published contact, or null when the value does not look
 * like the declared method. The value is user input: it is never used as a
 * raw URL, only after it matches a strict pattern.
 */
export function contactHref(method: ContactMethod, value: string): string | null {
  const trimmed = value.trim()
  switch (method) {
    case 'TELEGRAM': {
      const match = /^@?([A-Za-z0-9_]{5,32})$/.exec(trimmed)
      return match ? `https://t.me/${match[1]}` : null
    }
    case 'EMAIL':
      return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(trimmed)
        ? `mailto:${encodeURIComponent(trimmed).replace('%40', '@')}`
        : null
    case 'PHONE': {
      if (!/^\+?[\d\s()-]{6,20}$/.test(trimmed)) return null
      return `tel:${trimmed.replace(/[^\d+]/g, '')}`
    }
  }
}
