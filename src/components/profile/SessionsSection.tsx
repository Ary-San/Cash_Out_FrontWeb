import { useState } from 'react'
import { Laptop, Loader2, LogOut, Mail, MapPin, MessageCircle, Smartphone, Zap, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { isPhone, lastActive, sessionSummary } from '@/lib/sessions'
import { sessionService } from '@/services/sessionService'
import type { ConnectionInfo, SessionInfo } from '@/types/sessions'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { SettingsSection } from '@/components/profile/SettingsSection'
import { Button } from '@/components/ui/button'

/**
 * Las sesiones abiertas de la cuenta: dispositivo, lugar aproximado e IP tapada.
 * Si aparece un dispositivo o un distrito que no es tuyo, se cierra ahi mismo (y
 * deja de entrar en el acto), o se cierran todas las demas de una vez.
 */
export function SessionsSection() {
  const [reload, setReload] = useState(0)
  const sessions = useApiQuery(['sessions', reload], (signal) => sessionService.list(signal))
  const [closing, setClosing] = useState<string | null>(null)
  const [confirmAll, setConfirmAll] = useState(false)
  const [closingAll, setClosingAll] = useState(false)
  const connections = useApiQuery(['connections', reload], (signal) => sessionService.connections(signal))
  const list = sessions.data ?? []
  const others = list.filter((session) => !session.current).length
  // WhatsApp y el atajo tambien se cortan con "Cerrar todas las demas".
  const cuttable = (connections.data ?? []).filter((connection) => connection.kind !== 'GMAIL').length

  const close = async (session: SessionInfo) => {
    setClosing(session.id)
    try {
      await sessionService.close(session.id)
      toast.success('Sesión cerrada', { description: `${session.device ?? 'Ese dispositivo'} ya no puede entrar a tu cuenta.` })
      setReload((n) => n + 1)
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setClosing(null)
  }

  const closeOthers = async () => {
    setClosingAll(true)
    try {
      const { closed, connections: cut } = await sessionService.closeOthers()
      toast.success(closed === 1 ? 'Cerramos 1 sesión' : `Cerramos ${closed} sesiones`, {
        description: cut > 0 ? 'También desconectamos tu WhatsApp y el atajo. Vuelve a vincularlos si eran tuyos.' : 'Solo sigue abierta la de este dispositivo.',
      })
      setConfirmAll(false)
      setReload((n) => n + 1)
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setClosingAll(false)
  }

  return (
    <SettingsSection
      id="perfil-sesiones"
      title="Sesiones activas"
      description="Dónde está abierta tu cuenta. Si ves un dispositivo o un distrito que no reconoces, ciérralo y cambia tu contraseña."
      footer={
        <>
          <span className="text-xs text-muted-foreground">El lugar sale de la conexión y es aproximado: con datos móviles puede mostrar un distrito cercano.</span>
          <Button variant="outline" size="sm" disabled={others === 0 && cuttable === 0} onClick={() => setConfirmAll(true)} className="max-sm:w-full">
            <LogOut aria-hidden="true" />
            Cerrar todas las demás
          </Button>
        </>
      }
    >
      {sessions.error && !sessions.data ? (
        <p className="px-3.5 py-3 text-sm text-destructive">{userMessage(toApiError(sessions.error))}</p>
      ) : !sessions.data ? (
        <p className="flex items-center gap-2 px-3.5 py-3 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Cargando tus sesiones…
        </p>
      ) : (
        <ul aria-label="Sesiones activas" className="divide-y">
          {list.map((session) => {
            const Icon = isPhone(session) ? Smartphone : Laptop
            return (
              <li key={session.id} aria-label={sessionSummary(session)} className="flex items-center gap-3 px-3.5 py-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                  <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium">
                    {session.device ?? 'Dispositivo desconocido'}
                    {session.current && (
                      <span className="rounded-full border border-gain/40 px-2 py-0.5 text-[11px] font-medium text-gain">Este dispositivo</span>
                    )}
                  </p>
                  <p className="flex items-center gap-1 text-[13px] text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0 self-start mt-0.5" aria-hidden="true" />
                    <span>{session.location ?? 'Ubicación desconocida'}</span>
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {session.ip ? `IP ${session.ip} · ` : ''}
                    {session.current ? 'Activa ahora' : `Activa ${lastActive(session.lastUsedAt)}`}
                  </p>
                </div>
                {!session.current && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={closing !== null}
                    onClick={() => void close(session)}
                    aria-label={`Cerrar la sesión de ${session.device ?? 'ese dispositivo'}`}
                  >
                    {closing === session.id ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                    Cerrar
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {connections.data && connections.data.length > 0 && (
        <ConnectionList items={connections.data} onClosed={() => setReload((n) => n + 1)} />
      )}
      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title="¿Cerrar todas las demás sesiones?"
        description={`Se cierran ${others === 1 ? 'la otra sesión' : `las otras ${others} sesiones`} y dejan de entrar en el acto.${cuttable > 0 ? ' También se desconectan tu WhatsApp y el atajo de iPhone (luego los vuelves a vincular si eran tuyos).' : ''} Esta queda abierta.`}
        confirmLabel="Cerrar todas"
        pendingLabel="Cerrando…"
        onConfirm={() => void closeOthers()}
        pending={closingAll}
      />
    </SettingsSection>
  )
}

const CONNECTION_ICON: Record<ConnectionInfo['kind'], LucideIcon> = { WHATSAPP: MessageCircle, SHORTCUT: Zap, GMAIL: Mail }

/**
 * Los accesos que no son sesiones: sobreviven a cerrar las sesiones y a cambiar la
 * contrasena, asi que tambien se ven (y se quitan) aqui.
 */
function ConnectionList({ items, onClosed }: { items: ConnectionInfo[]; onClosed: () => void }) {
  const [closing, setClosing] = useState<string | null>(null)
  const remove = async (connection: ConnectionInfo) => {
    setClosing(connection.kind)
    try {
      await sessionService.closeConnection(connection.kind)
      toast.success(`${connection.label} desconectado`)
      onClosed()
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setClosing(null)
  }

  return (
    <div className="border-t">
      <p className="px-3.5 pt-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">Conexiones</p>
      <ul aria-label="Conexiones" className="divide-y">
        {items.map((connection) => {
          const Icon = CONNECTION_ICON[connection.kind]
          return (
            <li key={connection.kind} className="flex items-center gap-3 px-3.5 py-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
                <Icon className="size-5 text-muted-foreground" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{connection.label}</p>
                <p className="truncate text-[13px] text-muted-foreground">{connection.detail}</p>
                <p className="text-xs text-muted-foreground">
                  {connection.lastUsedAt ? `Usado ${lastActive(connection.lastUsedAt)}` : 'Sin uso todavía'}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={closing !== null}
                onClick={() => void remove(connection)}
                aria-label={`Quitar ${connection.label}`}
              >
                {closing === connection.kind ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                Quitar
              </Button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
