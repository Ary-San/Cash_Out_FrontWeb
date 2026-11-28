import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Loader2, RefreshCw, Share2, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { formatSoles, formatTokens } from '@/lib/format'
import { recapShareText } from '@/lib/recap'
import { cn } from '@/lib/utils'
import { recapService } from '@/services/recapService'
import type { MonthlyRecap } from '@/types/recap'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const MONTH = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function currentMonth(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' }).slice(0, 7)
}

/** Los ultimos 12 meses para elegir. */
function lastMonths(): string[] {
  const [y, m] = currentMonth().split('-').map(Number)
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1))
    return d.toISOString().slice(0, 7)
  })
}

/**
 * "Tu mes en Cash-Out": las cifras del mes (calculadas por el backend) y un resumen
 * escrito por Claude con un consejo. Se escribe al pedirlo y queda guardado.
 */
export default function MonthRecapPage() {
  const [params, setParams] = useSearchParams()
  const month = /^\d{4}-\d{2}$/.test(params.get('mes') ?? '') ? (params.get('mes') as string) : currentMonth()
  const query = useApiQuery(['recap', month], (signal) => recapService.get(month, signal))
  const [written, setWritten] = useState<MonthlyRecap | null>(null)
  const [busy, setBusy] = useState(false)
  const data = written?.month === month ? written : query.data
  const monthName = MONTH.format(new Date(`${month}-01T00:00:00Z`))

  const generate = async () => {
    setBusy(true)
    try {
      setWritten(await recapService.generate(month))
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setBusy(false)
  }

  const share = async () => {
    if (!data) return
    const text = recapShareText(data.facts, monthName)
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        toast.success('Copiado: pégalo donde quieras. No lleva montos.')
      }
    } catch {
      // Cerrar el menu de compartir no es un error.
    }
  }

  if (query.error && !query.data) return <ErrorState error={query.error} onRetry={query.reload} title="No pudimos cargar tu mes" />

  const f = data?.facts
  return (
    <div className="space-y-6">
      <PageHeader
        title="Tu mes en Cash-Out"
        description="Tus cifras del mes y un resumen escrito para ti, con un consejo para el siguiente."
        actions={
          <select
            aria-label="Mes"
            className="h-9 rounded-md border bg-background px-3 text-sm capitalize"
            value={month}
            onChange={(e) => setParams({ mes: e.target.value })}
          >
            {lastMonths().map((m) => (
              <option key={m} value={m}>
                {MONTH.format(new Date(`${m}-01T00:00:00Z`))}
              </option>
            ))}
          </select>
        }
      />

      {!f ? (
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      ) : f.movements === 0 ? (
        <p className="text-sm text-muted-foreground">No hay movimientos en {monthName}. Anota algunos y vuelve.</p>
      ) : (
        <>
          <section aria-label="Cifras del mes" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Entró" value={formatSoles(f.income)} />
            <Stat label="Gastaste" value={formatSoles(f.expense)} />
            <Stat
              label={f.net >= 0 ? 'Ahorraste' : 'Gastaste de más'}
              value={`${formatSoles(Math.abs(f.net))}${f.savedPercent !== null && f.net >= 0 ? ` · ${f.savedPercent} %` : ''}`}
              tone={f.net >= 0 ? 'text-income' : 'text-destructive'}
            />
            <Stat label="Fichas ganadas" value={formatTokens(f.tokensEarned)} />
          </section>

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 text-accent-ink" aria-hidden="true" />
                Tu resumen
              </CardTitle>
              <div className="flex gap-2">
                {data.recap && (
                  <Button variant="outline" size="sm" onClick={() => void share()}>
                    <Share2 aria-hidden="true" />
                    Compartir (sin montos)
                  </Button>
                )}
                {data.canGenerate && (
                  <Button size="sm" variant={data.recap ? 'ghost' : 'default'} disabled={busy} onClick={() => void generate()}>
                    {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : data.recap ? <RefreshCw aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
                    {busy ? 'Escribiendo…' : data.recap ? 'Escribir de nuevo' : 'Escribir mi resumen'}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3" aria-live="polite">
              {data.recap ? (
                <>
                  <p className="font-display text-2xl">{data.recap.headline}</p>
                  {data.recap.paragraphs.map((p, i) => (
                    <p key={i} className="text-sm leading-6">
                      {p}
                    </p>
                  ))}
                  <p className="rounded-lg bg-accent/40 p-3 text-sm">
                    <strong>Para el próximo mes:</strong> {data.recap.tip}
                  </p>
                </>
              ) : data.available ? (
                <p className="text-sm text-muted-foreground">Toca «Escribir mi resumen» y en unos segundos lo tienes, con las cifras de arriba.</p>
              ) : (
                <p className="text-sm text-muted-foreground">El resumen escrito no está disponible ahora. Tus cifras sí.</p>
              )}
            </CardContent>
          </Card>

          {f.categories.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">En qué se te fue</CardTitle>
              </CardHeader>
              <CardContent>
                <ul aria-label="Gasto por categoría" className="space-y-2.5">
                  {f.categories.map((c) => (
                    <li key={c.category} className="text-sm">
                      <div className="flex justify-between gap-2">
                        <span>
                          {c.name}
                          {c.overBudget && <span className="text-destructive"> · pasó su presupuesto</span>}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatSoles(c.spent)} · {c.share} %
                          {c.change !== null && (
                            <span className={cn('ml-1', c.change > 0 ? 'text-destructive' : 'text-income')}>
                              ({c.change > 0 ? '+' : ''}
                              {c.change} %)
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                        <div className="h-full rounded-full bg-accent-ink" style={{ width: `${c.share}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">Entre paréntesis, el cambio frente al mes anterior.</p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border p-3.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('text-lg font-semibold tabular-nums', tone)}>{value}</p>
    </div>
  )
}
