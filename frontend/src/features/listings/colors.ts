// Түстердің экрандағы үлгісі (сүзгідегі және карточкадағы дөңгелек белгі үшін).

import type { Color } from '../../api/types'

export const COLOR_SWATCH: Record<Color, string> = {
  BLACK: '#28282c',
  WHITE: '#ffffff',
  GRAY: '#8c9096',
  RED: '#c83232',
  BLUE: '#2d5ab4',
  GREEN: '#328c50',
  YELLOW: '#ebc332',
  BROWN: '#785032',
  // «Басқа түс»: түрлі түсті градиент.
  OTHER: 'conic-gradient(#c83232, #ebc332, #328c50, #2d5ab4, #9650aa, #c83232)',
}
