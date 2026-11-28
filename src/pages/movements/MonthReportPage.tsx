import { useSearchParams } from 'react-router'
import { Printer } from 'lucide-react'
import { useApiQuery } from '@/hooks/useApiQuery'
import { formatSoles } from '@/lib/format'
import { movementService } from '@/services/movementService'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/button'

const MONTH = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const DAY = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function currentMonth(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' }).slice(0, 7)
}

/**
 * El mes en una hoja: totales, gasto por categoria con su presupuesto y cada
 * movimiento. "Imprimir o guardar PDF" usa el dialogo del navegador, que en todos
 * deja guardar como PDF; al imprimir se esconden la barra lateral y los botones.
 */
export default function MonthReportPage() {
  const [params] = useSearchParams()
  const month = /^\d{4}-\d{2}$/.test(params.get('mes') ?? '') ? (params.get('mes') as string) : currentMonth()
  const report = useApiQuery(['report', month], (signal) => movementService.report(month, signal))
  const title = MONTH.format(new Date(`${month}-01T00:00:00Z`)).replace(/^./, (c) => c.toUpperCase())

  if (report.error && !report.data) return <ErrorState error={report.error} onRetry={report.reload} title="No pudimos armar el reporte" />
  const data = report.data

  return (
    <article className="mx-auto max-w-3xl space-y-6 print:max-w-none print:text-[12px]">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Cash-Out · reporte del mes</p>
          <h1 className="font-display text-4xl">{title}</h1>
        </div>
        <Button onClick={() => window.print()} disabled={!data} className="print:hidden">
          <Printer aria-hidden="true" />
          Imprimir o guardar PDF
        </Button>
      </header>

      {!data ? (
        <div className="h-64 animate-pulse rounded-2xl bg-muted print:hidden" />
      ) : (
        <>
          <section aria-label="Totales" className="grid grid-cols-3 gap-3">
            {[
              ['Entró', data.income],
              ['Gastaste', data.expense],
              [data.net >= 0 ? 'Ahorraste' : 'Gastaste de más', Math.abs(data.net)],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-xl border p-3.5">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-xl font-semibold tabular-nums">{formatSoles(value as number)}</p>
              </div>
            ))}
          </section>

          {data.categories.length > 0 && (
            <section aria-labelledby="reporte-categorias">
              <h2 id="reporte-categorias" className="mb-2 text-base font-medium">Gasto por categoría</h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-1.5 font-medium">Categoría</th>
                    <th className="py-1.5 text-right font-medium">Gastado</th>
                    <th className="py-1.5 text-right font-medium">Presupuesto</th>
                  </tr>
                </thead>
                <tbody>
                  {data.categories.map((line) => (
                    <tr key={line.category} className="border-b last:border-0">
                      <td className="py-1.5">{line.name}</td>
                      <td className="py-1.5 text-right tabular-nums">{formatSoles(line.spent)}</td>
                      <td className={`py-1.5 text-right tabular-nums ${line.limit !== null && line.spent > line.limit ? 'text-destructive' : ''}`}>
                        {line.limit === null ? '—' : formatSoles(line.limit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <section aria-labelledby="reporte-movimientos">
            <h2 id="reporte-movimientos" className="mb-2 text-base font-medium">Movimientos ({data.movements.length})</h2>
            {data.movements.length === 0 ? (
              <p className="text-sm text-muted-foreground">No hay movimientos en este mes.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-1.5 font-medium">Fecha</th>
                    <th className="py-1.5 font-medium">Descripción</th>
                    <th className="py-1.5 text-right font-medium">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {data.movements.map((movement) => (
                    <tr key={`${movement.kind}-${movement.id}`} className="border-b last:border-0 break-inside-avoid">
                      <td className="py-1.5 whitespace-nowrap text-muted-foreground">{DAY.format(new Date(`${movement.date}T00:00:00Z`))}</td>
                      <td className="py-1.5">{movement.label}</td>
                      <td className={`py-1.5 text-right tabular-nums ${movement.kind === 'INCOME' ? 'text-income' : ''}`}>
                        {movement.kind === 'INCOME' ? '+' : '−'}
                        {formatSoles(movement.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <p className="text-xs text-muted-foreground">Montos en soles. Generado por Cash-Out, un proyecto académico de educación financiera.</p>
        </>
      )}
    </article>
  )
}
