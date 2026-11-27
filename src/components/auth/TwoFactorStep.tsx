import { useId, useState, type FormEvent } from 'react'
import { Loader2, ShieldCheck, TriangleAlert } from 'lucide-react'
import { toApiError, userMessage } from '@/api/errors'
import { useAuth } from '@/hooks/useAuth'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { AUTH_INPUT, AuthHeading } from '@/pages/auth/AuthGlassFrame'

/**
 * El segundo paso del inicio de sesion: la contrasena (o Google) ya paso, falta el
 * codigo de la app autenticadora. Acepta tambien un codigo de recuperacion, para
 * quien perdio el celular. Cinco codigos incorrectos y hay que volver a empezar.
 */
export function TwoFactorStep() {
  const { completeTwoFactor, cancelTwoFactor } = useAuth()
  const id = useId()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!code.trim()) {
      setError('Escribe el código de tu app autenticadora.')
      return
    }
    setPending(true)
    setError(null)
    try {
      // GuestOnly redirige al abrirse la sesion.
      await completeTwoFactor(code.trim())
    } catch (err) {
      const apiError = toApiError(err)
      setError(apiError.status === 401 ? (apiError.serverMessage ?? 'El código no es correcto.') : userMessage(apiError))
      setCode('')
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <AuthHeading title="Un paso" accent="más" description="Tu cuenta tiene verificación en dos pasos. Escribe el código de 6 dígitos de tu app autenticadora." />
      {error && (
        <Alert variant="destructive">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-6">
        <FieldGroup>
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor={id}>Código</FieldLabel>
            <Input
              id={id}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              inputMode="text"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={13}
              placeholder="123456"
              className={`${AUTH_INPUT} text-center font-mono text-lg tracking-[0.3em]`}
              aria-invalid={!!error}
              autoFocus
            />
            <FieldDescription>¿Sin tu celular? Escribe uno de tus códigos de recuperación (XXXXX-XXXXX). Cada uno sirve una vez.</FieldDescription>
          </Field>
        </FieldGroup>
        <Button type="submit" size="lg" disabled={pending} className="h-12 w-full rounded-full text-[15px]">
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
          {pending ? 'Verificando…' : 'Verificar y entrar'}
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={cancelTwoFactor}>
          Volver a iniciar sesión
        </Button>
      </form>
    </div>
  )
}
