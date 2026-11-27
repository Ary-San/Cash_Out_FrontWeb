import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toApiError } from '@/api/errors'
import { tokenStore, type SessionEndReason } from '@/api/tokenStore'
import { authService } from '@/services/authService'
import { isTwoFactorChallenge, type AuthResponse, type LoginRequest, type RegisterRequest, type Role, type TwoFactorChallenge, type User } from '@/types/auth'
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext'

/** Traduce los eventos de tokenStore en usuario y estado de sesion para la UI. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>(() =>
    tokenStore.hasSession() ? 'restoring' : 'anonymous',
  )
  const [endReason, setEndReason] = useState<SessionEndReason | null>(null)
  const [attempt, setAttempt] = useState(0)
  // El segundo paso pendiente: la contrasena (o Google) ya paso, falta el codigo.
  const [challenge, setChallenge] = useState<string | null>(null)

  useEffect(() => {
    return tokenStore.subscribe((event) => {
      if (event.type === 'refreshed') {
        if (event.auth.user) setUser(event.auth.user)
        setStatus('authenticated')
        setEndReason(null)
      } else {
        setUser(null)
        setStatus('anonymous')
        setEndReason(event.reason)
      }
    })
  }, [])

  useEffect(() => {
    if (!tokenStore.hasSession()) return

    // StrictMode lo ejecuta dos veces; el refresh de un solo vuelo evita gastar el token dos veces.
    let active = true
    authService.restore().catch((error: { status?: number }) => {
      if (!active) return
      // Un 401 ya cerro la sesion; cualquier otro error es que el servidor no respondio.
      if (error.status !== 401) setStatus('unavailable')
    })
    return () => {
      active = false
    }
  }, [attempt])

  /** La sesion, o el desafio del segundo paso (y entonces null). */
  const settle = useCallback((auth: AuthResponse | TwoFactorChallenge): User | null => {
    if (isTwoFactorChallenge(auth)) {
      setChallenge(auth.twoFactorChallenge)
      return null
    }
    setChallenge(null)
    return auth.user
  }, [])

  const login = useCallback(
    async (request: LoginRequest, signal?: AbortSignal) => settle(await authService.login(request, signal)),
    [settle],
  )

  const register = useCallback(async (request: RegisterRequest, signal?: AbortSignal) => {
    const result = await authService.register(request, signal)
    return { user: result.user, verificationRequired: 'emailVerificationRequired' in result }
  }, [])

  const verifyEmail = useCallback(
    async (token: string, signal?: AbortSignal) => settle(await authService.verifyEmail(token, signal)),
    [settle],
  )

  const loginWithGoogle = useCallback(async (credential: string) => settle(await authService.google(credential)), [settle])

  const completeTwoFactor = useCallback(
    async (code: string) => {
      if (!challenge) throw new Error('No hay un inicio de sesión pendiente.')
      try {
        const auth = await authService.verifyTwoFactor(challenge, code)
        setChallenge(null)
        return auth.user
      } catch (err) {
        // Vencido o sin intentos: hay que volver a poner la contrasena.
        if (toApiError(err).serverMessage?.includes('venció')) setChallenge(null)
        throw err
      }
    },
    [challenge],
  )

  const cancelTwoFactor = useCallback(() => setChallenge(null), [])

  const logout = useCallback(() => authService.logout(), [])

  const retryRestore = useCallback(() => {
    setStatus('restoring')
    setAttempt((n) => n + 1)
  }, [])

  const hasRole = useCallback((role: Role) => user?.roles.includes(role) ?? false, [user])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      endReason,
      login,
      register,
      verifyEmail,
      loginWithGoogle,
      twoFactorChallenge: challenge,
      completeTwoFactor,
      cancelTwoFactor,
      logout,
      updateUser: setUser,
      retryRestore,
      hasRole,
    }),
    [status, user, endReason, login, register, verifyEmail, loginWithGoogle, challenge, completeTwoFactor, cancelTwoFactor, logout, retryRestore, hasRole],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
