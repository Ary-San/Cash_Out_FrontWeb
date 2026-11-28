import { useId, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useAsyncAction } from '@/hooks/useAsyncAction'
import { useAuth } from '@/hooks/useAuth'
import { userService } from '@/services/userService'
import { GoogleCredentialButton } from '@/components/auth/GoogleCredentialButton'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SettingsRow, SettingsSection } from '@/components/profile/SettingsSection'
import type { DeleteAccountRequest } from '@/types/auth'

/** Lo que hay que escribir para confirmar: un clic suelto no borra una cuenta entera. */
const WORD = 'ELIMINAR'

/**
 * Eliminar la cuenta pide dos cosas: escribir ELIMINAR y volver a probar que es su
 * dueno —la contrasena, o pasar otra vez por Google si la cuenta entra con
 * Google—. Lo segundo lo exige el backend, por lo mismo que lo exige el cambio de
 * contrasena: el token de acceso dice que alguien entro con esta cuenta, no que
 * sea su dueno ahora, y aqui no hay vuelta atras.
 */
export function DeactivateAccount({ googleOnly, twoFactor = false }: { googleOnly: boolean; twoFactor?: boolean }) {
  const { logout } = useAuth()
  const inputId = useId()
  const passwordId = useId()
  const [confirming, setConfirming] = useState(false)
  const [typed, setTyped] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const codeId = useId()
  // Con verificacion en dos pasos, tambien el codigo de la app.
  const ready = typed.trim().toUpperCase() === WORD && (!twoFactor || code.trim().length > 0)
  const twoFactorCode = twoFactor ? code.trim() : undefined

  const remove = useAsyncAction(async (proof: DeleteAccountRequest) => {
    try {
      await userService.deleteMe(proof)
    } catch (err) {
      // El dialogo queda abierto: lo normal aqui es una contrasena mal escrita.
      toast.error(userMessage(toApiError(err)))
      return
    }
    toast.success('Eliminamos tu cuenta y todos tus datos.')
    await logout()
  })

  const open = (next: boolean) => {
    setConfirming(next)
    if (!next) {
      setTyped('')
      setPassword('')
      setCode('')
    }
  }

  return (
    <SettingsSection
      id="perfil-baja"
      title="Eliminar cuenta"
      description="Lo que hagas aquí no se puede deshacer."
      className="border-destructive/30"
    >
      <SettingsRow
        label="Eliminar la cuenta"
        description="Se borran tu cuenta y todos tus datos: movimientos, metas, ahorro, fichas, portafolio y la conexión con Gmail. Después puedes registrarte de nuevo con este correo, desde cero."
      >
        <div className="flex md:justify-end">
          <Button
            variant="outline"
            className="text-destructive hover:text-destructive max-sm:w-full"
            onClick={() => open(true)}
          >
            <Trash2 aria-hidden="true" />
            Eliminar mi cuenta
          </Button>
        </div>
      </SettingsRow>
      <ConfirmDialog
        open={confirming}
        onOpenChange={open}
        title="¿Eliminar tu cuenta?"
        description="Se borra todo y no se puede recuperar. Si solo quieres salir, usa «Cerrar sesión»."
        confirmLabel="Eliminar todo"
        pendingLabel="Eliminando…"
        onConfirm={() => void remove.run({ password, twoFactorCode })}
        pending={remove.isPending}
        confirmDisabled={!ready || password.length === 0}
        confirmHidden={googleOnly}
      >
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <label htmlFor={inputId} className="text-sm">
              Escribe <b>{WORD}</b> para confirmar
            </label>
            <Input
              id={inputId}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              disabled={remove.isPending}
            />
          </div>
          {twoFactor && (
            <div className="grid gap-1.5">
              <label htmlFor={codeId} className="text-sm">
                Código de tu app autenticadora (o uno de recuperación)
              </label>
              <Input
                id={codeId}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="one-time-code"
                maxLength={13}
                className="font-mono tracking-widest"
                disabled={remove.isPending}
              />
            </div>
          )}
          {googleOnly ? (
            <div className="grid gap-1.5">
              <span className="text-sm">Confirma con la cuenta de Google con la que entras</span>
              {remove.isPending ? (
                <span className="inline-flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Eliminando…
                </span>
              ) : (
                <GoogleCredentialButton
                  disabled={!ready}
                  onCredential={(googleCredential) => void remove.run({ googleCredential, twoFactorCode })}
                />
              )}
              {!ready && (
                <span className="text-xs text-muted-foreground">
                  Escribe {WORD}{twoFactor ? ' y el código' : ''} arriba para habilitar el botón.
                </span>
              )}
            </div>
          ) : (
            <div className="grid gap-1.5">
              <label htmlFor={passwordId} className="text-sm">
                Tu contraseña
              </label>
              <PasswordInput
                id={passwordId}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                disabled={remove.isPending}
              />
            </div>
          )}
        </div>
      </ConfirmDialog>
    </SettingsSection>
  )
}
