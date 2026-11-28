import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useAuth } from '@/hooks/useAuth'
import { applyServerFieldErrors } from '@/lib/formErrors'
import { changePasswordSchema, type ChangePasswordValues } from '@/lib/validation'
import { userService } from '@/services/userService'
import { PasswordChecklist } from '@/components/forms/PasswordChecklist'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { SettingsError, SettingsRow, SettingsSection } from '@/components/profile/SettingsSection'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const EMPTY: ChangePasswordValues = { currentPassword: '', newPassword: '', confirmPassword: '' }

/** @param twoFactor la cuenta tiene verificacion en dos pasos: cambiar la contrasena tambien pide el codigo */
export function PasswordForm({ email, twoFactor = false }: { email: string; twoFactor?: boolean }) {
  const { login, logout } = useAuth()
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string>()
  const form = useForm<ChangePasswordValues>({ resolver: zodResolver(changePasswordSchema), defaultValues: EMPTY })
  const { errors, isSubmitting } = form.formState
  const newPassword = useWatch({ control: form.control, name: 'newPassword' })

  const onSubmit = async ({ currentPassword, newPassword: password }: ChangePasswordValues) => {
    setCodeError(undefined)
    if (twoFactor && !code.trim()) {
      setCodeError('Escribe el código de tu app autenticadora.')
      return
    }
    try {
      await userService.changePassword({ currentPassword, newPassword: password, twoFactorCode: twoFactor ? code.trim() : undefined })
    } catch (err) {
      const error = toApiError(err)
      // Con 2FA, un 401 puede ser el codigo: el backend lo dice en el mensaje.
      if (twoFactor && error.status === 401 && error.serverMessage?.includes('código')) {
        setCodeError(error.serverMessage)
        return
      }
      // El backend responde 401 a una contrasena actual equivocada; el cliente ya descarto que sea la sesion.
      if (error.status === 401) {
        form.setError('currentPassword', { type: 'server', message: 'La contraseña actual no es correcta.' }, { shouldFocus: true })
      } else if (
        !applyServerFieldErrors(error, form.setError, ['currentPassword', 'newPassword'], {
          newPassword: 'La contraseña no cumple todos los requisitos.',
        })
      ) {
        toast.error(userMessage(error))
      }
      return
    }

    form.reset(EMPTY)
    setCode('')
    // El cambio cierra todas las sesiones, tambien esta: se entra de nuevo con la contrasena nueva.
    try {
      // Con verificacion en dos pasos, volver a entrar pide otro codigo: mejor desde el login.
      if (twoFactor || !(await login({ email, password }))) throw new Error('second step')
      toast.success('Contraseña actualizada', { description: 'Cerramos tu sesión en los demás dispositivos.' })
    } catch {
      toast.success('Contraseña actualizada', { description: 'Vuelve a iniciar sesión con tu contraseña nueva.' })
      await logout()
    }
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
      <SettingsSection
        id="perfil-seguridad"
        title="Contraseña"
        description="Al cambiar la contraseña se cierra tu sesión en los demás dispositivos."
        footer={
          <Button type="submit" disabled={isSubmitting} className="ml-auto max-sm:w-full">
            {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
            {isSubmitting ? 'Cambiando…' : 'Cambiar contraseña'}
          </Button>
        }
      >
        <SettingsRow label="Contraseña actual" htmlFor="password-current" description="La que usas hoy para entrar.">
          <PasswordInput
            id="password-current"
            autoComplete="current-password"
            aria-invalid={!!errors.currentPassword}
            aria-describedby="password-current-error"
            {...form.register('currentPassword')}
          />
          <SettingsError id="password-current-error" message={errors.currentPassword?.message} />
        </SettingsRow>
        <SettingsRow label="Contraseña nueva" htmlFor="password-new" description="Tiene que ser distinta de la actual.">
          <PasswordInput
            id="password-new"
            autoComplete="new-password"
            aria-invalid={!!errors.newPassword}
            aria-describedby="password-rules password-new-error"
            {...form.register('newPassword')}
          />
          <PasswordChecklist id="password-rules" value={newPassword} />
          <SettingsError id="password-new-error" message={errors.newPassword?.message} />
        </SettingsRow>
        <SettingsRow label="Repite la contraseña nueva" htmlFor="password-confirm" description="Para descartar un error de tipeo.">
          <PasswordInput
            id="password-confirm"
            autoComplete="new-password"
            aria-invalid={!!errors.confirmPassword}
            aria-describedby="password-confirm-error"
            {...form.register('confirmPassword')}
          />
          <SettingsError id="password-confirm-error" message={errors.confirmPassword?.message} />
        </SettingsRow>
        {twoFactor && (
          <SettingsRow label="Código de verificación" htmlFor="password-2fa" description="El de tu app autenticadora, o uno de recuperación.">
            <Input
              id="password-2fa"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="one-time-code"
              maxLength={13}
              className="font-mono tracking-widest"
              aria-invalid={!!codeError}
              aria-describedby="password-2fa-error"
            />
            <SettingsError id="password-2fa-error" message={codeError} />
          </SettingsRow>
        )}
      </SettingsSection>
    </form>
  )
}
