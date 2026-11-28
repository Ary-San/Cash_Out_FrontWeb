import { useId, useState, type FormEvent } from 'react'
import { Loader2, PiggyBank, Settings2 } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { CATEGORY_META } from '@/lib/categories'
import { formatSoles } from '@/lib/format'
import { cn } from '@/lib/utils'
import { budgetService } from '@/services/budgetService'
import type { Budget } from '@/types/budgets'
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '@/types/movements'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

/**
 * Los presupuestos del mes: cuanto se lleva gastado de lo que uno se propuso en
 * cada categoria. Al 80 % la barra se pone en alerta, al 100 % en rojo; los avisos
 * de la campanita salen solos al anotar el gasto.
 */
export function BudgetsCard() {
  const [reload, setReload] = useState(0)
  const budgets = useApiQuery(['budgets', reload], (signal) => budgetService.list(signal))
  const [editing, setEditing] = useState(false)
  const list = budgets.data ?? []

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <PiggyBank className="size-4 text-muted-foreground" aria-hidden="true" />
          Presupuestos del mes
        </CardTitle>
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          <Settings2 aria-hidden="true" />
          {list.length > 0 ? 'Editar' : 'Crear'}
        </Button>
      </CardHeader>
      <CardContent>
        {budgets.error && !budgets.data ? (
          <p className="text-sm text-destructive">{userMessage(toApiError(budgets.error))}</p>
        ) : !budgets.data ? (
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
        ) : list.length === 0 ? (
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>Ponte un tope por categoría (por ejemplo, S/ 300 en comida) y te avisamos al llegar al 80 % y al 100 %.</p>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Crear mi primer presupuesto</Button>
          </div>
        ) : (
          <ul aria-label="Presupuestos" className="space-y-3.5">
            {list.map((budget) => (
              <BudgetRow key={budget.category} budget={budget} />
            ))}
          </ul>
        )}
      </CardContent>
      <BudgetsDialog
        open={editing}
        onOpenChange={setEditing}
        current={list}
        onSaved={() => {
          setEditing(false)
          setReload((n) => n + 1)
        }}
      />
    </Card>
  )
}

function BudgetRow({ budget }: { budget: Budget }) {
  const meta = CATEGORY_META[budget.category]
  const percent = Math.round(budget.share * 100)
  const tone = budget.share >= 1 ? 'bg-destructive' : budget.share >= 0.8 ? 'bg-warning' : 'bg-accent-ink'
  return (
    <li aria-label={`${budget.name}: ${formatSoles(budget.spent)} de ${formatSoles(budget.limit)}, ${percent} %`}>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 font-medium">
          <meta.icon className="size-3.5" style={{ color: meta.color }} aria-hidden="true" />
          {budget.name}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatSoles(budget.spent)} de {formatSoles(budget.limit)}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className={cn('h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none', tone)} style={{ width: `${Math.min(percent, 100)}%` }} />
      </div>
      <p className={cn('mt-1 text-xs tabular-nums', budget.share >= 1 ? 'text-destructive' : 'text-muted-foreground')}>
        {budget.share >= 1 ? `Te pasaste por ${formatSoles(budget.spent - budget.limit)}` : `Te quedan ${formatSoles(budget.remaining)} · ${percent} %`}
      </p>
    </li>
  )
}

/** Un campo por categoria: con monto crea o cambia el presupuesto, vacio lo quita. */
function BudgetsDialog({ open, onOpenChange, current, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; current: Budget[]; onSaved: () => void }) {
  const id = useId()
  const [values, setValues] = useState<Partial<Record<ExpenseCategory, string>>>({})
  const [saving, setSaving] = useState(false)
  const initial = (category: ExpenseCategory) => {
    const found = current.find((b) => b.category === category)
    return found ? String(found.limit) : ''
  }
  const value = (category: ExpenseCategory) => values[category] ?? initial(category)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const invalid = EXPENSE_CATEGORIES.find((c) => value(c).trim() && !/^\d{1,7}([.,]\d{1,2})?$/.test(value(c).trim()))
    if (invalid) {
      toast.error(`Revisa el monto de ${CATEGORY_META[invalid].label}: hasta 2 decimales.`)
      return
    }
    setSaving(true)
    try {
      for (const category of EXPENSE_CATEGORIES) {
        const text = value(category).trim().replace(',', '.')
        const had = initial(category) !== ''
        if (text && Number(text) > 0) {
          if (Number(text) !== Number(initial(category))) await budgetService.set(category, Number(text))
        } else if (had) {
          await budgetService.remove(category)
        }
      }
      toast.success('Presupuestos guardados')
      setValues({})
      onSaved()
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setSaving(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) setValues({}); onOpenChange(next) }}>
      <DialogContent className="sm:max-w-md">
        <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Presupuestos por categoría</DialogTitle>
            <DialogDescription>Cuánto quieres gastar al mes en cada una. Deja vacío lo que no quieras limitar.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2.5">
            {EXPENSE_CATEGORIES.map((category) => {
              const meta = CATEGORY_META[category]
              return (
                <div key={category} className="grid grid-cols-[1fr_9rem] items-center gap-3">
                  <label htmlFor={`${id}-${category}`} className="flex items-center gap-2 text-sm">
                    <meta.icon className="size-4" style={{ color: meta.color }} aria-hidden="true" />
                    {meta.label}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">S/</span>
                    <Input
                      id={`${id}-${category}`}
                      inputMode="decimal"
                      placeholder="Sin tope"
                      value={value(category)}
                      onChange={(e) => setValues((prev) => ({ ...prev, [category]: e.target.value }))}
                      className="pl-8 text-right tabular-nums"
                    />
                  </div>
                </div>
              )
            })}
          </div>
          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
