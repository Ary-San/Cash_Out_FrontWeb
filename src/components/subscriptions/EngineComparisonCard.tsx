import { FlaskConical } from 'lucide-react'
import { formatDateTime } from '@/lib/format'
import type { EngineComparison, EngineComparisonLine } from '@/types/subscriptions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * Mientras el motor nuevo corre en prueba (modo sombra): que cambiaria frente a la
 * lista de ahora. No cambia nada; sirve para decidir si se activa.
 */
export function EngineComparisonCard({ comparison }: { comparison: EngineComparison }) {
  const { onlyLegacy, onlySie, probable, agreed } = comparison
  if (!comparison.lastRun) return null
  const nothing = onlyLegacy.length + onlySie.length + probable.length === 0

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FlaskConical className="size-4" aria-hidden="true" />
          Motor nuevo en prueba
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Revisó los mismos correos de tu última búsqueda ({formatDateTime(comparison.lastRun)}). Todavía no cambia esta lista: es para comparar.
          {agreed.length > 0 && ` Coinciden en ${agreed.length}.`}
          {comparison.mergedDuplicates > 0 && ` Junta ${comparison.mergedDuplicates} repetida${comparison.mergedDuplicates === 1 ? '' : 's'}.`}
        </p>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {nothing && <p className="text-muted-foreground">Ve lo mismo que la lista de ahora.</p>}
        <Group title="No las considera suscripciones" lines={onlyLegacy} />
        <Group title="Encontró además" lines={onlySie} />
        <Group title="Las ve probables (te pediría confirmarlas)" lines={probable} />
      </CardContent>
    </Card>
  )
}

function Group({ title, lines }: { title: string; lines: EngineComparisonLine[] }) {
  if (lines.length === 0) return null
  return (
    <section aria-label={title}>
      <h3 className="font-medium">{title}</h3>
      <ul className="mt-1 space-y-1">
        {lines.map((line) => (
          <li key={line.service}>
            {line.service}
            {line.detail && <span className="text-muted-foreground"> — {line.detail}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}
