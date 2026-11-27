import { useId, useState, type FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, Download, KeyRound, Loader2, ShieldCheck, ShieldOff } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { useAuth } from '@/hooks/useAuth'
import { twoFactorService } from '@/services/twoFactorService'
import type { TwoFactorProof, TwoFactorSetup } from '@/types/twoFactor'
import { GoogleCredentialButton } from '@/components/auth/GoogleCredentialButton'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { SettingsRow, SettingsSection } from '@/components/profile/SettingsSection'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

type Flow =
  | { kind: 'closed' }
  | { kind: 'enable-proof' }
  | { kind: 'enable-scan'; setup: TwoFactorSetup }
  | { kind: 'codes'; codes: string[]; fresh: boolean }
  | { kind: 'disable' }
  | { kind: 'regenerate' }

/**
 * La verificacion en dos pasos: al entrar, ademas de la contrasena, el codigo de
 * una app autenticadora. Activarla tiene tres pasos —probar quien es, escanear el
 * QR y confirmar el primer codigo— y termina mostrando los codigos de
 * recuperacion, una sola vez.
 */
export function TwoFactorSection() {
  const { user, updateUser } = useAuth()
  const [reload, setReload] = useState(0)
  const status = useApiQuery(['2fa', reload], (signal) => twoFactorService.status(signal))
  const [flow, setFlow] = useState<Flow>({ kind: 'closed' })
  const data = status.data
  if (!user) return null

  const close = () => setFlow({ kind: 'closed' })
  const refresh = () => setReload((n) => n + 1)

  return (
    <SettingsSection
      id="perfil-2fa"
      title="Verificación en dos pasos"
      description="Al entrar, además de tu contraseña, te pedimos un código de tu app autenticadora (Google Authenticator, Microsoft Authenticator, Authy o 1Password). Así, aunque alguien sepa tu contraseña, no puede entrar."
      footer={
        <>
          <span className="text-xs text-muted-foreground">
            {!data
              ? ' '
              : !data.available
                ? 'No está disponible en este servidor por ahora.'
                : data.enabled
                  ? `Te quedan ${data.recoveryCodesLeft} códigos de recuperación.`
                  : 'Recomendado: tu cuenta guarda tu plata y tus metas.'}
          </span>
          <span className="flex gap-2">
            {data?.enabled ? (
              <>
                <Button variant="outline" size="sm" onClick={() => setFlow({ kind: 'regenerate' })}>
                  <KeyRound aria-hidden="true" />
                  Códigos nuevos
                </Button>
                <Button variant="outline" size="sm" onClick={() => setFlow({ kind: 'disable' })}>
                  <ShieldOff aria-hidden="true" />
                  Desactivar
                </Button>
              </>
            ) : (
              <Button size="sm" disabled={!data?.available} onClick={() => setFlow({ kind: 'enable-proof' })}>
                <ShieldCheck aria-hidden="true" />
                Activar
              </Button>
            )}
          </span>
        </>
      }
    >
      <SettingsRow label="Estado" description={data?.enabled ? 'Te pedimos el código cada vez que entras.' : 'Solo te pedimos tu contraseña.'}>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${data?.enabled ? 'border-gain/40 text-gain' : ''}`}>
          {data?.enabled ? 'Activa' : 'Inactiva'}
        </span>
      </SettingsRow>

      <Dialog open={flow.kind !== 'closed'} onOpenChange={(open) => !open && flow.kind !== 'codes' && close()}>
        <DialogContent className="sm:max-w-md">
          {flow.kind === 'enable-proof' && (
            <ProofStep
              title="Activar la verificación en dos pasos"
              description="Primero confirma que eres tú."
              googleOnly={user.googleOnly}
              needsCode={false}
              submitLabel="Continuar"
              onSubmit={async (proof) => setFlow({ kind: 'enable-scan', setup: await twoFactorService.setup(proof) })}
            />
          )}
          {flow.kind === 'enable-scan' && (
            <ScanStep
              setup={flow.setup}
              onEnabled={(codes) => {
                setFlow({ kind: 'codes', codes, fresh: true })
                refresh()
              }}
            />
          )}
          {flow.kind === 'codes' && (
            <CodesStep
              codes={flow.codes}
              fresh={flow.fresh}
              onDone={() => {
                close()
                if (flow.fresh) toast.success('Verificación en dos pasos activa', { description: 'Cerramos tu sesión en los demás dispositivos.' })
              }}
            />
          )}
          {flow.kind === 'disable' && (
            <ProofStep
              title="Desactivar la verificación en dos pasos"
              description="Tu cuenta quedará protegida solo por tu contraseña."
              googleOnly={user.googleOnly}
              needsCode
              submitLabel="Desactivar"
              destructive
              onSubmit={async (proof) => {
                await twoFactorService.disable(proof)
                updateUser({ ...user, twoFactorEnabled: false })
                refresh()
                close()
                toast.success('Verificación en dos pasos desactivada')
              }}
            />
          )}
          {flow.kind === 'regenerate' && (
            <ProofStep
              title="Códigos de recuperación nuevos"
              description="Los que tienes ahora dejarán de servir."
              googleOnly={user.googleOnly}
              needsCode
              codeOnly
              submitLabel="Generar"
              onSubmit={async (proof) => {
                const codes = await twoFactorService.regenerate(proof.code ?? '')
                setFlow({ kind: 'codes', codes, fresh: false })
                refresh()
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </SettingsSection>
  )
}

/** Contrasena (o Google, si la cuenta no tiene) y, si hace falta, el codigo de la app. */
function ProofStep({
  title,
  description,
  googleOnly,
  needsCode,
  codeOnly = false,
  submitLabel,
  destructive = false,
  onSubmit,
}: {
  title: string
  description: string
  googleOnly: boolean
  needsCode: boolean
  codeOnly?: boolean
  submitLabel: string
  destructive?: boolean
  onSubmit: (proof: TwoFactorProof) => Promise<void>
}) {
  const passwordId = useId()
  const codeId = useId()
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (proof: TwoFactorProof) => {
    setPending(true)
    setError(null)
    try {
      await onSubmit(proof)
    } catch (err) {
      const apiError = toApiError(err)
      setError(apiError.serverMessage ?? userMessage(apiError))
      setPending(false)
    }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run({ password: codeOnly || googleOnly ? undefined : password, code: needsCode ? code.trim() : undefined })
  }
  const ready = (codeOnly || googleOnly || password.length > 0) && (!needsCode || code.trim().length > 0)

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {!codeOnly && !googleOnly && (
        <div className="grid gap-1.5">
          <label htmlFor={passwordId} className="text-sm">Tu contraseña</label>
          <PasswordInput id={passwordId} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" disabled={pending} />
        </div>
      )}
      {needsCode && (
        <div className="grid gap-1.5">
          <label htmlFor={codeId} className="text-sm">Código de tu app (o uno de recuperación)</label>
          <Input id={codeId} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" maxLength={13} className="font-mono tracking-widest" disabled={pending} />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!codeOnly && googleOnly ? (
        <div className="grid gap-1.5">
          <span className="text-sm">Confirma con tu cuenta de Google</span>
          {pending ? (
            <span className="inline-flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Un momento…
            </span>
          ) : (
            <GoogleCredentialButton
              disabled={needsCode && code.trim().length === 0}
              onCredential={(googleCredential) => void run({ googleCredential, code: needsCode ? code.trim() : undefined })}
            />
          )}
        </div>
      ) : (
        <DialogFooter>
          <Button type="submit" variant={destructive ? 'destructive' : 'default'} disabled={!ready || pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {submitLabel}
          </Button>
        </DialogFooter>
      )}
    </form>
  )
}

/** El QR (o la clave a mano) y el primer codigo, que es el que la activa. */
function ScanStep({ setup, onEnabled }: { setup: TwoFactorSetup; onEnabled: (codes: string[]) => void }) {
  const codeId = useId()
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      onEnabled(await twoFactorService.enable(code.trim()))
    } catch (err) {
      const apiError = toApiError(err)
      setError(apiError.serverMessage ?? userMessage(apiError))
      setCode('')
      setPending(false)
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Escanea el código</DialogTitle>
        <DialogDescription>Abre tu app autenticadora, toca «Agregar» y escanea este código. Después escribe los 6 dígitos que te muestra.</DialogDescription>
      </DialogHeader>
      <div className="mx-auto rounded-2xl bg-white p-3">
        <QRCodeSVG value={setup.otpauthUri} size={176} marginSize={0} title="Código QR para tu app autenticadora" />
      </div>
      <div className="grid gap-1 text-center">
        <span className="text-xs text-muted-foreground">¿No puedes escanear? Escribe esta clave en la app:</span>
        <span className="flex items-center justify-center gap-1.5">
          <code className="font-mono text-sm tracking-wider">{setup.secret}</code>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Copiar la clave"
            onClick={() => void navigator.clipboard?.writeText(setup.secret.replace(/\s/g, '')).then(() => toast.success('Clave copiada'))}
          >
            <Copy aria-hidden="true" />
          </Button>
        </span>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={codeId} className="text-sm">Código de 6 dígitos</label>
        <Input id={codeId} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} className="text-center font-mono text-lg tracking-[0.3em]" disabled={pending} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <DialogFooter>
        <Button type="submit" disabled={code.trim().length < 6 || pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Activar
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Los codigos de recuperacion, que se ven una sola vez. */
function CodesStep({ codes, fresh, onDone }: { codes: string[]; fresh: boolean; onDone: () => void }) {
  const text = `Códigos de recuperación de Cash-Out\nCada uno sirve una sola vez para entrar sin tu celular.\n\n${codes.join('\n')}\n`
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'cash-out-codigos-de-recuperacion.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{fresh ? 'Listo: guarda tus códigos de recuperación' : 'Tus códigos nuevos'}</DialogTitle>
        <DialogDescription>
          Si pierdes el celular, entras con uno de estos códigos. Cada uno sirve una vez. Guárdalos en un lugar seguro: no los volveremos a mostrar.
        </DialogDescription>
      </DialogHeader>
      <ul aria-label="Códigos de recuperación" className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/40 p-3 font-mono text-sm">
        {codes.map((code) => (
          <li key={code} className="text-center tracking-wider">{code}</li>
        ))}
      </ul>
      <DialogFooter className="gap-2 sm:justify-between">
        <span className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void navigator.clipboard?.writeText(text).then(() => toast.success('Códigos copiados'))}>
            <Copy aria-hidden="true" />
            Copiar
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={download}>
            <Download aria-hidden="true" />
            Descargar
          </Button>
        </span>
        <Button type="button" onClick={onDone}>Ya los guardé</Button>
      </DialogFooter>
    </div>
  )
}
