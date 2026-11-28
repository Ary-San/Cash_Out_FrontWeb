import { Check, CircleHelp, X } from 'lucide-react'
import { formatDate, formatDollars, formatSoles } from '@/lib/format'
import type { FeedbackVerdict, Subscription, SubscriptionProof, SubscriptionStatus } from '@/types/subscriptions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

const STATUS: Record<SubscriptionStatus, { label: string; className: string }> = {
  ACTIVE: { label: 'Activa', className: 'bg-income/15 text-income' },
  PAYMENT_FAILED: { label: 'Pago rechazado', className: 'bg-destructive/10 text-destructive' },
  MAYBE_EXPIRED: { label: 'Posiblemente vencida', className: 'bg-warning/20 text-foreground' },
  CANCELLED: { label: 'Cancelada', className: 'bg-muted text-muted-foreground' },
}
const LIFECYCLE = {
  ACTIVE: { label: 'Activa', className: 'bg-income/15 text-income' },
  CANCELLED: { label: 'Cancelada', className: 'bg-muted text-muted-foreground' },
  EXPIRED: { label: 'Vencida', className: 'bg-muted text-muted-foreground' },
  POSSIBLY_EXPIRED: { label: 'Posiblemente vencida', className: 'bg-warning/20 text-foreground' },
  UNKNOWN: { label: 'Sin datos recientes', className: 'bg-muted text-muted-foreground' },
} as const
const BILLING = {
  PAYMENT_FAILED: { label: 'Pago rechazado', className: 'bg-destructive/10 text-destructive' },
  PAST_DUE: { label: 'Pago pendiente', className: 'bg-destructive/10 text-destructive' },
  TRIAL: { label: 'En prueba gratis', className: 'bg-accent text-accent-ink' },
} as const
const PERIOD: Record<Subscription['period'], string> = {
  MONTHLY: 'al mes',
  YEARLY: 'al año',
  WEEKLY: 'a la semana',
  QUARTERLY: 'cada 3 meses',
  SEMIANNUAL: 'cada 6 meses',
  UNKNOWN: '',
}
const EVENT: Record<NonNullable<Subscription['lastEvent']>, string> = {
  CHARGE: 'cobro',
  RENEWAL_NOTICE: 'aviso de renovación',
  TRIAL_END: 'fin de la prueba gratis',
  PAYMENT_FAILED: 'pago rechazado',
  CANCELLED: 'cancelación',
}
const PROOF: Record<string, string> = {
  AUTO_RENEWAL: 'Renovación automática',
  EXPLICIT_PERIOD: 'Periodo',
  NEXT_BILLING_DATE: 'Próximo cobro',
  ACTIVE_PLAN: 'Plan',
  TRIAL_CONVERSION: 'Prueba que pasa a pago',
  CANCELLATION: 'Cancelación',
  PAYMENT_FAILURE: 'Pago rechazado',
  COMPATIBLE_PAYMENTS: 'Cobros que se repiten',
  THREE_CYCLES: 'Tres cobros o más',
  KNOWN_SUBSCRIPTION_SERVICE: 'Servicio por suscripción',
}

const money = (s: Subscription) => (s.amount === null ? 'Monto sin leer' : s.currency === 'USD' ? formatDollars(s.amount) : formatSoles(s.amount))

interface SubscriptionCardProps {
  subscription: Subscription
  busy: boolean
  onCancelled: () => void
  onFeedback: (verdict: FeedbackVerdict) => void
}

/** Una suscripcion (o un pago fijo): monto, estados, fechas, por que se detecto y lo que la persona puede decir de ella. */
export function SubscriptionCard({ subscription: s, busy, onCancelled, onFeedback }: SubscriptionCardProps) {
  const fromEngine = s.engine === 'SIE' && !!s.lifecycle
  const lifecycle = fromEngine && s.lifecycle ? LIFECYCLE[s.lifecycle] : STATUS[s.status]
  const billing = fromEngine && s.billing && s.billing in BILLING ? BILLING[s.billing as keyof typeof BILLING] : null
  const ended = s.status === 'CANCELLED' || s.lifecycle === 'CANCELLED' || s.lifecycle === 'EXPIRED'
  const all = (s.proofs ?? []).filter((p) => PROOF[p.type])
  // "Tres cobros o más" ya dice lo de "cobros que se repiten": una sola línea.
  const proofs = all.some((p) => p.type === 'THREE_CYCLES') ? all.filter((p) => p.type !== 'COMPATIBLE_PAYMENTS') : all
  const bill = s.kind === 'RECURRING_BILL'

  return (
    <Card className="h-full">
      <CardContent className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-medium break-words">{s.service}</p>
            <p className="text-sm tabular-nums">
              {money(s)} <span className="text-muted-foreground">{PERIOD[s.period]}</span>
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge className={lifecycle.className}>{lifecycle.label}</Badge>
            {billing && <Badge className={billing.className}>{billing.label}</Badge>}
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          {s.lastChargeDate ? (
            <>Último cobro: {formatDate(s.lastChargeDate)} · </>
          ) : s.lastEventDate && s.lastEvent ? (
            <>
              Último {s.source === 'EMAIL' ? 'correo' : 'movimiento'}: {formatDate(s.lastEventDate)} ({EVENT[s.lastEvent]}) ·{' '}
            </>
          ) : null}
          {s.nextExpectedDate && <>Próximo: {formatDate(s.nextExpectedDate)} · </>}
          {s.trialEnds && s.billing === 'TRIAL' && <>Prueba gratis hasta: {formatDate(s.trialEnds)} · </>}
          {s.accessUntil && <>Acceso hasta: {formatDate(s.accessUntil)} · </>}
          {s.source === 'EMAIL' ? 'De tus correos' : 'De tus movimientos'}
        </p>

        {(s.status === 'PAYMENT_FAILED' || billing) && s.billing !== 'TRIAL' && (
          <p className="text-xs text-destructive">No pudieron cobrarte: revisa tu tarjeta en ese servicio.</p>
        )}
        {s.requiresReview && (
          <p className="text-xs text-muted-foreground">
            {s.engine === 'LEGACY'
              ? 'La encontró la búsqueda anterior, pero no hay pruebas claras de un cobro que se repita.'
              : 'Hay señales, pero no alcanzan para darla por segura. ¿Es una suscripción?'}
          </p>
        )}

        {proofs.length > 0 && (
          <details className="group text-xs">
            <summary className="cursor-pointer text-muted-foreground underline-offset-4 hover:underline">¿Por qué la detectamos?</summary>
            <ul className="mt-1.5 space-y-1">
              {proofs.map((p, i) => (
                <ProofLine key={i} proof={p} />
              ))}
            </ul>
          </details>
        )}

        <div className="flex flex-wrap gap-2">
          {s.requiresReview ? (
            <>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => onFeedback('IS_SUBSCRIPTION')}>
                <Check aria-hidden="true" />
                Es una suscripción
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => onFeedback('ONE_TIME')}>
                <X aria-hidden="true" />
                Es una compra única
              </Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => onFeedback('NOT_SURE')}>
                <CircleHelp aria-hidden="true" />
                No estoy seguro
              </Button>
            </>
          ) : (
            <>
              {!ended && (
                <Button size="sm" variant="outline" disabled={busy} onClick={onCancelled}>
                  {bill ? 'Ya lo di de baja' : 'Ya la cancelé'}
                </Button>
              )}
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => onFeedback('ONE_TIME')}>
                <X aria-hidden="true" />
                {bill ? 'No es un pago fijo' : 'No es una suscripción'}
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function ProofLine({ proof }: { proof: SubscriptionProof }) {
  return (
    <li>
      <span className="font-medium text-foreground">{PROOF[proof.type]}</span>
      {/* Las citas del correo van entre comillas; lo que calculamos (cobros que se repiten), sin ellas. */}
      {proof.quote &&
        (proof.source === 'EMAIL' ? (
          <>
            : <q className="text-muted-foreground">{proof.quote}</q>
          </>
        ) : (
          <span className="text-muted-foreground">: {proof.quote}</span>
        ))}
      {proof.date && <span className="text-muted-foreground"> · {formatDate(proof.date)}</span>}
    </li>
  )
}
