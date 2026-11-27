import { useEffect, useState } from 'react'
import { ExternalLink, MessageCircle, Unplug } from 'lucide-react'
import { toast } from 'sonner'
import { useTwoFactorPrompt } from '@/components/auth/TwoFactorPrompt'
import { toApiError, userMessage } from '@/api/errors'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { useApiQuery } from '@/hooks/useApiQuery'
import { WHATSAPP_COMMANDS, WHATSAPP_EXAMPLES, formatCountdown, formatPhone, secondsLeft, waLink } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'
import { whatsappService } from '@/services/whatsappService'
import type { WhatsAppStatus } from '@/types/whatsapp'
import { SettingsSection } from './SettingsSection'

/** Cada cuanto se pregunta si ya llego el codigo, mientras esta abierta la pagina. */
const POLL_MS = 4000

/**
 * WhatsApp: escribes tus gastos por chat y Cash-Out los anota. Para vincular,
 * el usuario manda desde su WhatsApp el codigo que le damos: eso prueba que el
 * numero es suyo.
 */
export function WhatsAppSection() {
  const { ask: askCode, dialog: codeDialog } = useTwoFactorPrompt()
  const status = useApiQuery(['whatsapp'], (signal) => whatsappService.status(signal))
  const [fresh, setFresh] = useState<WhatsAppStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [announced, setAnnounced] = useState(false)

  // Lo que devolvio "vincular" manda hasta que el estado del servidor lo alcanza.
  const data = status.data && (!fresh || status.data.linked || status.data.code === fresh.code) ? status.data : (fresh ?? status.data)
  const left = data?.code ? secondsLeft(data.codeExpiresAt, now) : 0
  const waiting = !!data && !data.linked && left > 0
  const reload = status.reload

  useEffect(() => {
    if (!waiting) return
    const tick = setInterval(() => setNow(Date.now()), 1000)
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') reload()
    }, POLL_MS)
    return () => {
      clearInterval(tick)
      clearInterval(poll)
    }
  }, [waiting, reload])

  // Se vinculo mientras esperabamos: se marca al dibujar y se avisa una vez, en un efecto.
  if (data?.linked && fresh && !announced) setAnnounced(true)
  useEffect(() => {
    if (announced) toast.success('¡Listo! Tu WhatsApp quedó vinculado.')
  }, [announced])

  const link = async () => {
    // Un numero vinculado sobrevive a cerrar las sesiones: con 2FA, pide el codigo.
    const code = await askCode('vincular tu WhatsApp')
    if (code === null) return
    setBusy(true)
    try {
      setFresh(await whatsappService.link(code))
      setAnnounced(false)
      setNow(Date.now())
      reload()
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    } finally {
      setBusy(false)
    }
  }

  const unlink = async () => {
    setBusy(true)
    try {
      await whatsappService.unlink()
      setFresh(null)
      toast.success('WhatsApp desvinculado.')
      reload()
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <SettingsSection
      id="perfil-whatsapp"
      title="WhatsApp"
      description="Escribe tus gastos como le escribirías a un amigo («taxi 12») y Cash-Out los anota solo, con sus fichas."
      footer={
        data?.linked ? (
          <>
            <span className="text-xs text-muted-foreground">Vinculado a {data.phone}</span>
            <span className="flex gap-2">
              <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirming(true)}>
                <Unplug aria-hidden="true" />
                Desvincular
              </Button>
              <Button size="sm" asChild>
                <a href={waLink(data.number, 'AYUDA')} target="_blank" rel="noreferrer">
                  <MessageCircle aria-hidden="true" />
                  Abrir el chat
                </a>
              </Button>
            </span>
          </>
        ) : undefined
      }
    >
      {status.error && !data ? (
        <p className="p-4 text-sm text-destructive">{userMessage(status.error)}</p>
      ) : !data ? (
        <p className="p-4 text-sm text-muted-foreground">Cargando…</p>
      ) : data.linked ? (
        <Help />
      ) : (
        <div className="space-y-4 p-4">
          {data.joinText && (
            <Step number={1} title="Únete al chat de prueba">
              <p className="text-sm text-muted-foreground">
                Manda «{data.joinText}» al {formatPhone(data.number)}. Es una sola vez: así lo pide el servicio de prueba de WhatsApp.
              </p>
              <Button variant="outline" size="sm" asChild>
                <a href={waLink(data.number, data.joinText)} target="_blank" rel="noreferrer">
                  <ExternalLink aria-hidden="true" />
                  Mandar el mensaje
                </a>
              </Button>
            </Step>
          )}
          <Step number={data.joinText ? 2 : 1} title="Vincula tu número">
            <p className="text-sm text-muted-foreground">Te damos un código. Al mandarlo desde tu WhatsApp, confirmamos que el número es tuyo.</p>
            {waiting ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-dashed border-accent-ink px-4 py-3">
                  <span className="font-mono text-2xl font-semibold tracking-widest tabular-nums select-all">{data.code}</span>
                  <span role="timer" className="text-xs text-muted-foreground">
                    Vence en {formatCountdown(left)}
                  </span>
                </div>
                <Button size="sm" asChild>
                  <a href={waLink(data.number, data.code!)} target="_blank" rel="noreferrer">
                    <MessageCircle aria-hidden="true" />
                    Mandar el código por WhatsApp
                  </a>
                </Button>
                <p role="status" className="text-xs text-muted-foreground">
                  Esperando tu mensaje… Si estás en la computadora, escribe el código en WhatsApp desde tu celular.
                </p>
              </div>
            ) : (
              <Button size="sm" disabled={busy} onClick={() => void link()}>
                {data.code ? 'Pedir otro código' : 'Vincular'}
              </Button>
            )}
          </Step>
          <Help />
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="¿Desvincular WhatsApp?"
        description="Tus mensajes dejarán de registrarse en Cash-Out. Lo ya anotado se queda."
        confirmLabel="Desvincular"
        onConfirm={() => void unlink()}
      />
      {codeDialog}
    </SettingsSection>
  )
}

function Step({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-ink">{number}</span>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-medium">{title}</p>
        {children}
      </div>
    </div>
  )
}

function Help({ className }: { className?: string }) {
  return (
    <div className={cn('space-y-1.5 p-4 text-sm', className)}>
      <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">Cómo escribirle</p>
      <p>{WHATSAPP_EXAMPLES.map((example) => `«${example}»`).join(' · ')}</p>
      <ul className="space-y-1 text-muted-foreground">
        {WHATSAPP_COMMANDS.map(({ command, meaning }) => (
          <li key={command}>
            <span className="font-medium text-foreground">{command}</span> · {meaning}
          </li>
        ))}
      </ul>
    </div>
  )
}
