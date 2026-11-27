import { http } from '@/api/client'
import { tokenStore } from '@/api/tokenStore'
import type { AuthResponse } from '@/types/auth'
import type { TwoFactorProof, TwoFactorSetup, TwoFactorStatus } from '@/types/twoFactor'

/** La verificacion en dos pasos de la cuenta propia. */
export const twoFactorService = {
  async status(signal?: AbortSignal): Promise<TwoFactorStatus> {
    const { data } = await http.get<TwoFactorStatus>('/users/me/2fa', { signal })
    return data
  },

  /** Paso 1: genera la clave (sin activarla). Pide la contrasena, o Google si la cuenta no tiene. */
  async setup(proof: TwoFactorProof): Promise<TwoFactorSetup> {
    const { data } = await http.post<TwoFactorSetup>('/users/me/2fa/setup', proof)
    return data
  },

  /**
   * Paso 2: el primer codigo la activa. El backend cierra todas las sesiones y
   * devuelve una nueva para este navegador; los codigos de recuperacion se muestran una vez.
   */
  async enable(code: string): Promise<string[]> {
    const { data } = await http.post<{ recoveryCodes: string[]; session: AuthResponse }>('/users/me/2fa/enable', { code })
    tokenStore.setSession(data.session)
    return data.recoveryCodes
  },

  async disable(proof: TwoFactorProof): Promise<void> {
    await http.post('/users/me/2fa/disable', proof)
  },

  /** Diez codigos nuevos; los anteriores dejan de servir. */
  async regenerate(code: string): Promise<string[]> {
    const { data } = await http.post<{ recoveryCodes: string[] }>('/users/me/2fa/recovery-codes', { code })
    return data.recoveryCodes
  },
}
