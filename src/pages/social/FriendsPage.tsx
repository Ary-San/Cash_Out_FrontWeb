import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { QRCodeSVG } from 'qrcode.react'
import { Ban, Check, ChevronRight, Copy, Medal, PiggyBank, Swords, UserMinus, UserPlus, X } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { formatTokens, initials } from '@/lib/format'
import { cn } from '@/lib/utils'
import { friendService } from '@/services/friendService'
import type { FriendPerson, FriendsList } from '@/types/social'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { SocialCardView } from '@/components/social/SocialCardView'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

/**
 * Amigos dentro de la app: tu codigo (y su QR), agregar por codigo, solicitudes,
 * el ranking semanal por fichas ganadas jugando y tu tarjeta social.
 */
export default function FriendsPage() {
  const [params, setParams] = useSearchParams()
  const [version, setVersion] = useState(0)
  const me = useApiQuery(['social-me', version], (signal) => friendService.me(signal))
  const friends = useApiQuery(['friends', version], (signal) => friendService.list(signal))
  const ranking = useApiQuery(['friends-ranking', version], (signal) => friendService.ranking(signal))
  const [code, setCode] = useState(params.get('codigo') ?? '')
  const [busy, setBusy] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ person: FriendPerson; action: 'remove' | 'block' } | null>(null)
  const refresh = () => setVersion((n) => n + 1)

  const act = async (key: string, action: () => Promise<FriendsList | unknown>, done: string) => {
    setBusy(key)
    try {
      await action()
      toast.success(done)
      refresh()
      return true
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
      return false
    } finally {
      setBusy(null)
    }
  }

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (!code.trim()) return
    if (await act('request', () => friendService.request(code), 'Solicitud enviada')) {
      setCode('')
      if (params.has('codigo')) setParams({}, { replace: true })
    }
  }

  if (me.error && !me.data) return <ErrorState error={me.error} onRetry={refresh} title="No pudimos cargar tus amigos" />

  const list = friends.data
  const link = me.data ? `${window.location.origin}/amigos?codigo=${me.data.code}` : ''

  return (
    <div className="space-y-6">
      <PageHeader
        title="Amigos"
        description="Agrega a tus amigos con su código, compara fichas ganadas jugando y mira sus insignias."
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/amigos/desafios">
                <Swords aria-hidden="true" />
                Desafíos
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/amigos/retos">
                <PiggyBank aria-hidden="true" />
                Retos de ahorro
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tu código</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-5">
            {me.data ? (
              <>
                <div className="rounded-xl bg-white p-2.5">
                  <QRCodeSVG value={link} size={112} marginSize={0} title="Código QR para agregarte como amigo" />
                </div>
                <div className="space-y-2">
                  <p className="font-mono text-2xl tracking-[0.2em]" aria-label={`Tu código es ${me.data.code.split('').join(' ')}`}>
                    {me.data.code}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void navigator.clipboard?.writeText(link).then(() => toast.success('Enlace copiado'))}
                  >
                    <Copy aria-hidden="true" />
                    Copiar enlace
                  </Button>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4"
                      checked={me.data.visible}
                      disabled={busy === 'visible'}
                      onChange={(e) =>
                        void act('visible', () => friendService.setVisible(e.target.checked), e.target.checked ? 'Tus amigos ya ven tu tarjeta' : 'Escondiste tu tarjeta')
                      }
                    />
                    Mis amigos pueden ver mi tarjeta
                  </label>
                </div>
              </>
            ) : (
              <div className="h-28 w-full animate-pulse rounded-xl bg-muted" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Agregar un amigo</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(event) => void send(event)} className="flex gap-2">
              <label htmlFor="friend-code" className="sr-only">
                Código de tu amigo
              </label>
              <Input
                id="friend-code"
                placeholder="Ej.: K7M2Q9XA"
                maxLength={12}
                autoComplete="off"
                className="font-mono uppercase"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <Button type="submit" disabled={busy === 'request' || !code.trim()}>
                <UserPlus aria-hidden="true" />
                Enviar
              </Button>
            </form>
            <p className="mt-2 text-xs text-muted-foreground">Pídele su código o que te pase su enlace. Le llega un aviso y tiene que aceptarte.</p>

            {list && list.incoming.length > 0 && (
              <section aria-label="Solicitudes recibidas" className="mt-4 space-y-2">
                <h3 className="text-sm font-medium">Te quieren agregar</h3>
                {list.incoming.map((r) => (
                  <div key={r.id} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm">
                    <span className="flex-1 font-medium">{r.name}</span>
                    <Button size="sm" disabled={busy === `in-${r.id}`} onClick={() => void act(`in-${r.id}`, () => friendService.accept(r.id), `${r.name} ya es tu amigo`)}>
                      <Check aria-hidden="true" />
                      Aceptar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Rechazar a ${r.name}`}
                      disabled={busy === `in-${r.id}`}
                      onClick={() => void act(`in-${r.id}`, () => friendService.reject(r.id), 'Solicitud rechazada')}
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </section>
            )}
            {list && list.outgoing.length > 0 && (
              <section aria-label="Solicitudes enviadas" className="mt-4 space-y-1.5">
                <h3 className="text-sm font-medium text-muted-foreground">Esperando respuesta</h3>
                {list.outgoing.map((r) => (
                  <div key={r.id} className="flex items-center gap-2 text-sm">
                    <span className="flex-1">{r.name}</span>
                    <Button size="sm" variant="ghost" onClick={() => void act(`out-${r.id}`, () => friendService.remove(r.userId), 'Solicitud cancelada')}>
                      Cancelar
                    </Button>
                  </div>
                ))}
              </section>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Medal className="size-4 text-accent-ink" aria-hidden="true" />
              Ranking de la semana
            </CardTitle>
            <p className="text-xs text-muted-foreground">Fichas ganadas jugando desde el lunes: minijuegos, salas y carreras.</p>
          </CardHeader>
          <CardContent>
            {!ranking.data ? (
              <div className="h-24 animate-pulse rounded-xl bg-muted" />
            ) : ranking.data.rows.length <= 1 ? (
              <p className="text-sm text-muted-foreground">Agrega amigos para competir. Por ahora llevas {formatTokens(ranking.data.rows[0]?.tokens ?? 0)}.</p>
            ) : (
              <ol aria-label="Ranking de la semana" className="space-y-1.5">
                {ranking.data.rows.map((row) => (
                  <li key={row.userId} className={cn('flex items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm', row.me && 'bg-accent/50 font-medium')}>
                    <span className="w-5 text-right tabular-nums text-muted-foreground">{row.position}</span>
                    <span className="flex-1">{row.me ? `${row.name} (tú)` : row.name}</span>
                    <span className="tabular-nums">{formatTokens(row.tokens)}</span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tus amigos ({list?.friends.length ?? 0})</CardTitle>
          </CardHeader>
          <CardContent>
            {!list ? (
              <div className="h-24 animate-pulse rounded-xl bg-muted" />
            ) : list.friends.length === 0 ? (
              <p className="text-sm text-muted-foreground">Todavía no tienes amigos en Cash-Out. Comparte tu código para empezar.</p>
            ) : (
              <ul aria-label="Tus amigos" className="divide-y">
                {list.friends.map((person) => (
                  <li key={person.userId} className="flex items-center gap-2 py-2">
                    <Link to={`/amigos/${person.userId}`} className="flex flex-1 items-center gap-2.5 rounded-md text-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-semibold" aria-hidden="true">
                        {initials(person.name)}
                      </span>
                      <span className="flex-1 font-medium">{person.name}</span>
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                    </Link>
                    <Button variant="ghost" size="icon" aria-label={`Eliminar a ${person.name}`} onClick={() => setConfirm({ person, action: 'remove' })}>
                      <UserMinus aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Bloquear a ${person.name}`} onClick={() => setConfirm({ person, action: 'block' })}>
                      <Ban aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {me.data && <SocialCardView card={me.data.card} mine />}

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm?.action === 'block' ? `¿Bloquear a ${confirm.person.name}?` : `¿Eliminar a ${confirm?.person.name ?? ''}?`}
        description={
          confirm?.action === 'block'
            ? 'Deja de ser tu amigo y ya no podrá mandarte solicitudes. No le avisamos.'
            : 'Deja de ver tu tarjeta y tú la suya. Pueden volver a agregarse con el código.'
        }
        confirmLabel={confirm?.action === 'block' ? 'Bloquear' : 'Eliminar'}
        pending={busy === 'confirm'}
        onConfirm={() => {
          if (!confirm) return
          const { person, action } = confirm
          void act(
            'confirm',
            () => (action === 'block' ? friendService.block(person.userId) : friendService.remove(person.userId)),
            action === 'block' ? `Bloqueaste a ${person.name}` : `Eliminaste a ${person.name}`,
          ).then(() => setConfirm(null))
        }}
      />
    </div>
  )
}
