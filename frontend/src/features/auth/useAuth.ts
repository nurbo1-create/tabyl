import { use } from 'react'
import { AuthContext } from './AuthProvider'
import type { AuthContextValue } from './AuthProvider'

/** Кіру күйі мен login/logout функцияларын алу; тек AuthProvider ішінде жұмыс істейді. */
export function useAuth(): AuthContextValue {
  const value = use(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
