import { useId, useState, type FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { CATEGORY_META } from '@/lib/categories'
import { todayIso } from '@/lib/dates'
import { formatSoles } from '@/lib/format'
import { previewMyShare } from '@/lib/splits'
import { friendService } from '@/services/friendService'
import { splitService } from '@/services/splitService'
import { useApiQuery } from '@/hooks/useApiQuery'
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '@/types/movements'
import type { SplitBill, SplitMode } from '@/types/splits'
import { FormDialogContent } from '@/components/forms/FormDialog'
import { AmountInput } from '@/components/movements/AmountInput'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

/** Un gasto ya anotado que se va a dividir: total, categoria y fecha salen de el. */
export interface SplitFromExpense {
  id: number
  amount: number
  description: string | null
  category: ExpenseCategory
}

interface SplitBillDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  expense?: SplitFromExpense
  /** Nombres sugeridos (por ejemplo, de la frase "entre 4 con Ana y Luis"). */
  names?: string[]
  onSaved: (bill: SplitBill) => void
}

export function SplitBillDialog({ open, onOpenChange, ...props }: SplitBillDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <SplitBillForm {...props} />}
    </Dialog>
  )
}

interface Person {
  key: number
  /** Un amigo de la app: ve su parte en su app. */
  friendUserId?: number
  name: string
  phone: string
  value: string
}

const MODES: { value: SplitMode; label: string }[] = [
  { value: 'EQUAL', label: 'Iguales' },
  { value: 'AMOUNT', label: 'Montos' },
  { value: 'PERCENT', label: 'Porcentajes' },
]

const toNumber = (text: string) => Number(text.trim().replace(',', '.'))

function SplitBillForm({ expense, names = [], onSaved }: Omit<SplitBillDialogProps, 'open' | 'onOpenChange'>) {
  const id = useId()
  const [title, setTitle] = useState(expense?.description ?? '')
  const [total, setTotal] = useState(expense ? String(expense.amount) : '')
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? 'FOOD')
  const [date, setDate] = useState(todayIso())
  const [paidByMe, setPaidByMe] = useState(true)
  const [mode, setMode] = useState<SplitMode>('EQUAL')
  const [includeMe, setIncludeMe] = useState(true)
  const [payer, setPayer] = useState('0')
  const [people, setPeople] = useState<Person[]>(() =>
    (names.length > 0 ? names : ['']).map((name, key) => ({ key, name, phone: '', value: '' })),
  )
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const friends = useApiQuery(['friends'], (signal) => friendService.list(signal))
  const friendList = friends.data?.friends ?? []

  const totalNumber = toNumber(total)
  const myShare = previewMyShare(totalNumber, mode, paidByMe ? includeMe : true, people.map((p) => toNumber(p.value)))
  const change = (key: number, patch: Partial<Person>) => setPeople((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (people.some((p) => !p.name.trim())) {
      setError('Cada persona necesita un nombre.')
      return
    }
    setPending(true)
    try {
      const bill = await splitService.create({
        ...(expense ? { expenseId: expense.id, title: title.trim() || undefined } : { title: title.trim(), total: totalNumber, category, date }),
        paidByMe: expense ? true : paidByMe,
        payerIndex: !expense && !paidByMe ? Number(payer) : undefined,
        mode,
        includeMe: paidByMe ? includeMe : true,
        people: people.map((p) => ({
          friendUserId: p.friendUserId,
          name: p.name.trim(),
          phone: p.phone.trim() || undefined,
          amount: mode === 'AMOUNT' ? toNumber(p.value) : undefined,
          percent: mode === 'PERCENT' ? toNumber(p.value) : undefined,
        })),
      })
      toast.success(bill.paidByMe ? `Cuenta dividida: te deben ${formatSoles(bill.pending)}` : `Cuenta guardada: debes ${formatSoles(bill.pending)}`)
      onSaved(bill)
    } catch (err) {
      setError(userMessage(toApiError(err)))
    }
    setPending(false)
  }

  return (
    <FormDialogContent
      title={expense ? 'Dividir este gasto' : 'Nueva cuenta compartida'}
      description={
        expense
          ? `El gasto de ${formatSoles(expense.amount)} queda como está; cada "me pagó" entra como un reembolso.`
          : 'Si pagaste tú, se anota el gasto completo y cada "me pagó" entra como reembolso. Si pagó otro, se anota tu parte cuando se la devuelvas.'
      }
      formId={`${id}-form`}
      submitLabel="Guardar cuenta"
      pendingLabel="Guardando…"
      pending={pending}
      error={error}
      className="sm:max-w-xl"
    >
      <form id={`${id}-form`} noValidate onSubmit={(event) => void submit(event)}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`${id}-title`}>Nombre de la cuenta</FieldLabel>
            <Input id={`${id}-title`} maxLength={80} placeholder="Ej.: Cena del sábado" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          {!expense && (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor={`${id}-total`}>Total</FieldLabel>
                  <AmountInput id={`${id}-total`} value={total} onChange={(e) => setTotal(e.target.value)} />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${id}-category`}>Categoría</FieldLabel>
                  <Select value={category} onValueChange={(value) => setCategory(value as ExpenseCategory)}>
                    <SelectTrigger id={`${id}-category`} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EXPENSE_CATEGORIES.map((c) => {
                        const { label, icon: Icon } = CATEGORY_META[c]
                        return (
                          <SelectItem key={c} value={c}>
                            <Icon aria-hidden="true" />
                            {label}
                          </SelectItem>
                        )
                      })}
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${id}-date`}>Fecha</FieldLabel>
                  <Input id={`${id}-date`} type="date" max={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
              </div>
              <Field>
                <FieldLabel id={`${id}-who`}>¿Quién pagó?</FieldLabel>
                <ToggleGroup type="single" variant="outline" aria-labelledby={`${id}-who`} value={paidByMe ? 'me' : 'other'} onValueChange={(v) => v && setPaidByMe(v === 'me')}>
                  <ToggleGroupItem value="me">Pagué yo</ToggleGroupItem>
                  <ToggleGroupItem value="other">Pagó otra persona</ToggleGroupItem>
                </ToggleGroup>
              </Field>
            </>
          )}
          <Field>
            <FieldLabel id={`${id}-mode`}>¿Cómo se divide?</FieldLabel>
            <ToggleGroup type="single" variant="outline" aria-labelledby={`${id}-mode`} value={mode} onValueChange={(v) => v && setMode(v as SplitMode)}>
              {MODES.map((m) => (
                <ToggleGroupItem key={m.value} value={m.value}>
                  {m.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {(expense || paidByMe) && (
              <label className="mt-1 flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={includeMe} onChange={(e) => setIncludeMe(e.target.checked)} />
                Yo también tengo una parte
              </label>
            )}
          </Field>

          <fieldset className="grid gap-2.5">
            <legend className="mb-1.5 text-sm font-medium">Con quiénes</legend>
            {people.map((person, index) => (
              <div key={person.key} className="grid grid-cols-[1fr_auto] items-start gap-2 sm:grid-cols-[1.3fr_1fr_7rem_auto]">
                {friendList.length > 0 ? (
                  <Select
                    value={person.friendUserId ? String(person.friendUserId) : 'otra'}
                    onValueChange={(value) => {
                      const friend = friendList.find((f) => String(f.userId) === value)
                      change(person.key, friend ? { friendUserId: friend.userId, name: friend.name } : { friendUserId: undefined })
                    }}
                  >
                    <SelectTrigger aria-label={`Quién es la persona ${index + 1}`} className="col-span-2 w-full sm:col-span-4">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="otra">Alguien de fuera de Cash-Out</SelectItem>
                      {friendList.map((f) => (
                        <SelectItem key={f.userId} value={String(f.userId)}>
                          {f.name} (amigo en Cash-Out)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
                <Input aria-label={`Nombre de la persona ${index + 1}`} placeholder="Nombre" maxLength={60} value={person.name} readOnly={!!person.friendUserId} onChange={(e) => change(person.key, { name: e.target.value })} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="sm:order-last"
                  aria-label={`Quitar a ${person.name || `la persona ${index + 1}`}`}
                  disabled={people.length === 1}
                  onClick={() => setPeople((list) => list.filter((p) => p.key !== person.key))}
                >
                  <X aria-hidden="true" />
                </Button>
                <Input
                  aria-label={`WhatsApp de ${person.name || `la persona ${index + 1}`} (opcional)`}
                  placeholder="WhatsApp (opcional)"
                  inputMode="tel"
                  value={person.phone}
                  onChange={(e) => change(person.key, { phone: e.target.value })}
                />
                {mode !== 'EQUAL' && (
                  <Input
                    aria-label={`${mode === 'AMOUNT' ? 'Monto' : 'Porcentaje'} de ${person.name || `la persona ${index + 1}`}`}
                    placeholder={mode === 'AMOUNT' ? 'S/' : '%'}
                    inputMode="decimal"
                    className="text-right tabular-nums"
                    value={person.value}
                    onChange={(e) => change(person.key, { value: e.target.value })}
                  />
                )}
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              disabled={people.length >= 20}
              onClick={() => setPeople((list) => [...list, { key: Math.max(...list.map((p) => p.key)) + 1, name: '', phone: '', value: '' }])}
            >
              <Plus aria-hidden="true" />
              Agregar persona
            </Button>
          </fieldset>

          {!expense && !paidByMe && (
            <Field>
              <FieldLabel htmlFor={`${id}-payer`}>Pagó</FieldLabel>
              <Select value={payer} onValueChange={setPayer}>
                <SelectTrigger id={`${id}-payer`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {people.map((p, index) => (
                    <SelectItem key={p.key} value={String(index)}>
                      {p.name.trim() || `Persona ${index + 1}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}

          <FieldDescription aria-live="polite">
            {myShare === null
              ? 'Completa el total y las partes para ver cuánto te toca.'
              : myShare < 0
                ? 'Las partes se pasan del total.'
                : `Tu parte: ${formatSoles(myShare)}. ${paidByMe || expense ? `Te deben ${formatSoles(Math.max(0, totalNumber - myShare))}.` : `Le debes ${formatSoles(myShare)} a quien pagó.`}`}
          </FieldDescription>
        </FieldGroup>
      </form>
    </FormDialogContent>
  )
}
