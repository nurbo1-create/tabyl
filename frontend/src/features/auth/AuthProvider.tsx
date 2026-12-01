import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useApi } from '../../api/ApiProvider'
import type { LoginInput, RegisterInput, User } from '../../api/types'

// Кіру күйі: тексерілуде (loading), қонақ (anonymous) немесе кірген (authenticated).
export type AuthState =
  | { status: 'loading'; user: null }
  /** `signedOut` адам «Шығу» батырмасын басқаннан кейін true болады. */
  | { status: 'anonymous'; user: null; signedOut?: boolean }
  | { status: 'authenticated'; user: User }

export type AuthContextValue = AuthState & {
  login: (input: LoginInput) => Promise<User>
  /** Тек аккаунт жасайды; кейін `login` арқылы кіру керек. */
  register: (input: RegisterInput) => Promise<User>
  logout: () => Promise<void>
  /** API 401 қайтарғанда шақырылады: сервердегі сессия аяқталған. */
  sessionExpired: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

const anonymous: AuthState = { status: 'anonymous', user: null }
const signedIn = (user: User): AuthState => ({ status: 'authenticated', user })

/**
 * Интерфейске арналған сессия күйі. Сессияның өзі backend-тегі HttpOnly cookie;
 * мұнда тек /auth/me кімді кірген деп айтқаны сақталады.
 */
export function AuthProvider({
  children,
  initialUser,
}: {
  children: ReactNode
  /** Бастапқы /auth/me сұранысын өткізіп жібереді (тесттер мен алдын ала қарау үшін). */
  initialUser?: User | null
}) {
  const { auth } = useApi()
  const [state, setState] = useState<AuthState>(() =>
    initialUser === undefined ? { status: 'loading', user: null } : initialUser ? signedIn(initialUser) : anonymous,
  )

  // Бет ашылғанда серверден сұраймыз: бұл браузерде кім кірген?
  useEffect(() => {
    if (initialUser !== undefined) return
    const controller = new AbortController()
    auth.me(controller.signal).then(
      (user) => {
        if (!controller.signal.aborted) setState(user ? signedIn(user) : anonymous)
      },
      () => {
        // Желі немесе сервер қатесі: қонақ деп санаймыз; қорғалған беттер қайта кіруді сұрайды.
        if (!controller.signal.aborted) setState(anonymous)
      },
    )
    return () => controller.abort()
  }, [auth, initialUser])

  const login = useCallback(
    async (input: LoginInput) => {
      const user = await auth.login(input)
      setState(signedIn(user))
      return user
    },
    [auth],
  )

  // Келісімшарт тіркелу сессия ашады деп уәде етпейді, сондықтан бет кейін
  // бөлек кіреді.
  const register = useCallback((input: RegisterInput) => auth.register(input), [auth])

  const logout = useCallback(async () => {
    await auth.logout()
    setState({ status: 'anonymous', user: null, signedOut: true })
  }, [auth])

  const sessionExpired = useCallback(() => setState(anonymous), [])

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, login, register, logout, sessionExpired }),
    [state, login, register, logout, sessionExpired],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
