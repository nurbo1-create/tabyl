import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useApi } from '../../api/ApiProvider'
import type { LoginInput, RegisterInput, User } from '../../api/types'

export type AuthState =
  | { status: 'loading'; user: null }
  /** `signedOut` is true right after the person pressed "log out". */
  | { status: 'anonymous'; user: null; signedOut?: boolean }
  | { status: 'authenticated'; user: User }

export type AuthContextValue = AuthState & {
  login: (input: LoginInput) => Promise<User>
  /** Creates the account only; sign in afterwards with `login`. */
  register: (input: RegisterInput) => Promise<User>
  logout: () => Promise<void>
  /** Call when the API answers 401: the server session is gone. */
  sessionExpired: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

const anonymous: AuthState = { status: 'anonymous', user: null }
const signedIn = (user: User): AuthState => ({ status: 'authenticated', user })

/**
 * Session state for the UI. The session itself is an HttpOnly cookie owned by
 * the backend; here we only remember who /auth/me says is signed in.
 */
export function AuthProvider({
  children,
  initialUser,
}: {
  children: ReactNode
  /** Skips the initial /auth/me call (tests and previews). */
  initialUser?: User | null
}) {
  const { auth } = useApi()
  const [state, setState] = useState<AuthState>(() =>
    initialUser === undefined ? { status: 'loading', user: null } : initialUser ? signedIn(initialUser) : anonymous,
  )

  useEffect(() => {
    if (initialUser !== undefined) return
    const controller = new AbortController()
    auth.me(controller.signal).then(
      (user) => {
        if (!controller.signal.aborted) setState(user ? signedIn(user) : anonymous)
      },
      () => {
        // Network or server failure: treat as signed out; protected pages ask to sign in again.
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

  // The contract does not promise that registration opens a session, so the
  // page signs in explicitly afterwards.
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
