import type { ContactMethod } from '../../api/types'

/**
 * Жарияланған байланыс үшін сілтеме жасайды, ал мән көрсетілген тәсілге ұқсамаса, null қайтарады.
 * Мәнді пайдаланушы енгізеді: ол ешқашан шикі URL ретінде қолданылмайды, тек қатаң үлгіге
 * сәйкес келгеннен кейін ғана (мысалы, javascript: сілтемесінен қорғау).
 */
export function contactHref(method: ContactMethod, value: string): string | null {
  const trimmed = value.trim()
  switch (method) {
    // Telegram: @username → https://t.me/username
    case 'TELEGRAM': {
      const match = /^@?([A-Za-z0-9_]{5,32})$/.exec(trimmed)
      return match ? `https://t.me/${match[1]}` : null
    }
    // Email: mailto: сілтемесі
    case 'EMAIL':
      return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(trimmed)
        ? `mailto:${encodeURIComponent(trimmed).replace('%40', '@')}`
        : null
    // Телефон: тек сандар мен + қалдырылып, tel: сілтемесі жасалады
    case 'PHONE': {
      if (!/^\+?[\d\s()-]{6,20}$/.test(trimmed)) return null
      return `tel:${trimmed.replace(/[^\d+]/g, '')}`
    }
  }
}
