import { useState } from 'react'
import { Link } from 'react-router'
import { Loader2, Mail, Repeat, Search } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { formatDollars, formatSoles } from '@/lib/format'
import { cn } from '@/lib/utils'
import { subscriptionService } from '@/services/subscriptionService'
import type { FeedbackVerdict, Subscription } from '@/types/subscriptions'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { EngineComparisonCard } from '@/components/subscriptions/EngineComparisonCard'
import { SubscriptionCard } from '@/components/subscriptions/SubscriptionCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const MONTHS = [3, 6, 12] as const
const FEEDBACK_DONE: Record<FeedbackVerdict, (service: string) => string> = {
  IS_SUBSCRIPTION: (s) => `Listo: ${s} queda como suscripción`,
  ONE_TIME: (s) => `Listo: no volveremos a mostrar ${s}`,
  NOT_SURE: () => 'La dejamos por confirmar',
}

/**
 * Suscripciones: las que salen de los correos (solo a pedido) y de cobros repetidos
 * en los movimientos. Las seguras, las que faltan confirmar y los pagos fijos de
 * servicios van aparte; cada una dice por que se detecto.
 */
export default function SubscriptionsPage() {
  const [version, setVersion] = useState(0)
  const query = useApiQuery(['subscriptions', version], (signal) => subscriptionService.list(signal))
  const shadow = query.data?.engine === 'SHADOW'
  const comparison = useApiQuery(['subscriptions-engine', version, shadow], (signal) =>
    shadow ? subscriptionService.comparison(signal) : Promise.resolve(null),
  )
  const [months, setMonths] = useState<(typeof MONTHS)[number]>(12)
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState<number | null>(null)
  const refresh = () => setVersion((n) => n + 1)

  const scan = async () => {
    setScanning(true)
    try {
      const result = await subscriptionService.scan(months)
      toast.success(result.found === 0 ? `Revisamos ${result.mailsRead} correos y no encontramos suscripciones.` : `Revisamos ${result.mailsRead} correos: ${result.found} suscripciones.`)
      refresh()
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setScanning(false)
  }

  const act = async (s: Subscription, action: () => Promise<unknown>, done: string) => {
    setBusy(s.id)
    try {
      await action()
      toast.success(done)
      refresh()
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setBusy(null)
  }

  if (query.error && !query.data) return <ErrorState error={query.error} onRetry={refresh} title="No pudimos cargar tus suscripciones" />
  const data = query.data
  const all = data?.subscriptions ?? []
  const confirmed = all.filter((s) => !s.requiresReview && s.kind !== 'RECURRING_BILL')
  const review = all.filter((s) => s.requiresReview)
  const bills = all.filter((s) => !s.requiresReview && s.kind === 'RECURRING_BILL')

  const card = (s: Subscription) => (
    <li key={s.id}>
      <SubscriptionCard
        subscription={s}
        busy={busy === s.id}
        onCancelled={() => void act(s, () => subscriptionService.markCancelled(s.id), `Anotamos que cancelaste ${s.service}`)}
        onFeedback={(verdict) => void act(s, () => subscriptionService.feedback(s.id, verdict), FEEDBACK_DONE[verdict](s.service))}
      />
    </li>
  )

  return (
    <div className="space-y-6">
      <PageHeader title="Suscripciones" description="Netflix, Spotify, el gimnasio… cuánto se te va al mes y cuándo te cobran." />

      {data && (data.monthlyPen > 0 || data.monthlyUsd > 0 || (data.billsMonthlyPen ?? 0) > 0) && (
        <section aria-label="Total" className="grid grid-cols-2 gap-3 sm:max-w-xl sm:grid-cols-3">
          <div className="rounded-xl border p-3.5">
            <p className="text-xs text-muted-foreground">Suscripciones al mes</p>
            <p className="text-xl font-semibold tabular-nums">
              {formatSoles(data.monthlyPen)}
              {data.monthlyUsd > 0 && <span className="block text-sm font-normal text-muted-foreground">+ {formatDollars(data.monthlyUsd)}</span>}
            </p>
          </div>
          <div className="rounded-xl border p-3.5">
            <p className="text-xs text-muted-foreground">Al año</p>
            <p className="text-xl font-semibold tabular-nums">{formatSoles(data.yearlyPen)}</p>
          </div>
          {(data.billsMonthlyPen ?? 0) > 0 && (
            <div className="rounded-xl border p-3.5">
              <p className="text-xs text-muted-foreground">Servicios al mes</p>
              <p className="text-xl font-semibold tabular-nums">{formatSoles(data.billsMonthlyPen ?? 0)}</p>
            </div>
          )}
        </section>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Mail className="size-4" aria-hidden="true" />
            Buscar en tus correos
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Revisamos en tu Gmail los recibos y avisos de los servicios, y los avisos de consumo de tu banco, y Claude los clasifica.
            Una compra suelta no cuenta: solo lo que se renueva o se cobra con un ritmo. No guardamos ningún correo: solo el servicio,
            el monto, las fechas y frases cortas que lo prueban. Una o dos búsquedas al día.
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <div role="radiogroup" aria-label="Cuántos meses revisar" className="inline-flex gap-1 rounded-lg bg-muted p-1">
            {MONTHS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={months === m}
                onClick={() => setMonths(m)}
                className={cn('rounded-md px-3 py-1.5 text-sm', months === m ? 'bg-background shadow-sm' : 'text-muted-foreground')}
              >
                {m} meses
              </button>
            ))}
          </div>
          <Button disabled={scanning} onClick={() => void scan()}>
            {scanning ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Search aria-hidden="true" />}
            {scanning ? 'Buscando…' : 'Buscar mis suscripciones'}
          </Button>
          <p className="w-full text-xs text-muted-foreground">
            Recomendamos 12 meses para encontrar también las anuales. ¿No conectaste Gmail? Hazlo en{' '}
            <Link to="/perfil/correos" className="underline underline-offset-4">
              tu perfil
            </Link>
            . Sin Gmail igual detectamos los cobros que se repiten en tus movimientos.
          </p>
        </CardContent>
      </Card>

      {shadow && comparison.data && <EngineComparisonCard comparison={comparison.data} />}

      {!data ? (
        <div className="h-40 animate-pulse rounded-2xl bg-muted" />
      ) : all.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="Todavía no encontramos suscripciones"
          description="Busca en tus correos o sigue anotando tus gastos: cuando un cobro se repita cada mes, aparecerá aquí."
        />
      ) : (
        <>
          {review.length > 0 && (
            <section aria-labelledby="suscripciones-por-confirmar" className="space-y-2">
              <div>
                <h2 id="suscripciones-por-confirmar" className="font-medium">
                  Por confirmar
                </h2>
                <p className="text-sm text-muted-foreground">No las sumamos al total hasta que nos digas qué son.</p>
              </div>
              <ul aria-label="Suscripciones por confirmar" className="grid gap-3 sm:grid-cols-2">
                {review.map(card)}
              </ul>
            </section>
          )}
          {confirmed.length > 0 && (
            <section aria-labelledby="suscripciones-confirmadas" className="space-y-2">
              <h2 id="suscripciones-confirmadas" className="font-medium">
                Tus suscripciones
              </h2>
              <ul aria-label="Tus suscripciones" className="grid gap-3 sm:grid-cols-2">
                {confirmed.map(card)}
              </ul>
            </section>
          )}
          {bills.length > 0 && (
            <section aria-labelledby="pagos-fijos" className="space-y-2">
              <div>
                <h2 id="pagos-fijos" className="font-medium">
                  Pagos fijos de servicios
                </h2>
                <p className="text-sm text-muted-foreground">Luz, agua, internet, teléfono: se repiten cada mes, aunque no son suscripciones.</p>
              </div>
              <ul aria-label="Pagos fijos de servicios" className="grid gap-3 sm:grid-cols-2">
                {bills.map(card)}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
