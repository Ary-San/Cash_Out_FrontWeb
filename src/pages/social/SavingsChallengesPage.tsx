import { useId, useState, type FormEvent } from 'react'
import { PiggyBank, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { todayIso } from '@/lib/dates'
import { formatDate, formatSoles } from '@/lib/format'
import { cn } from '@/lib/utils'
import { challengeService } from '@/services/challengeService'
import { friendService } from '@/services/friendService'
import type { SavingsChallenge } from '@/types/social'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { FormDialogContent } from '@/components/forms/FormDialog'
import { PageHeader } from '@/components/layout/PageHeader'
import { AmountInput } from '@/components/movements/AmountInput'
import { BackLink } from '@/components/navigation/BackLink'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

/**
 * Retos de ahorro con amigos: una meta comun que cada uno cumple con lo suyo. Lo
 * ahorrado es lo que entro menos lo que salio en esas fechas; de los demas solo se
 * ve el porcentaje. Al cumplirlo se ganan 30 fichas.
 */
export default function SavingsChallengesPage() {
  const [version, setVersion] = useState(0)
  const list = useApiQuery(['savings-challenges', version], (signal) => challengeService.savings(signal))
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState<number | null>(null)
  const refresh = () => setVersion((n) => n + 1)

  const respond = async (c: SavingsChallenge, accept: boolean) => {
    setBusy(c.id)
    try {
      await challengeService.respondSavings(c.id, accept)
      toast.success(accept ? '¡Te uniste al reto!' : 'Reto rechazado')
      refresh()
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setBusy(null)
  }

  if (list.error && !list.data) return <ErrorState error={list.error} onRetry={refresh} title="No pudimos cargar tus retos" />
  const visible = (list.data ?? []).filter((c) => c.myStatus !== 'DECLINED')

  return (
    <div className="space-y-6">
      <BackLink to="/amigos">Volver a amigos</BackLink>
      <PageHeader
        title="Retos de ahorro"
        description="Una meta con tus amigos, cada uno con lo suyo. Tus amigos ven tu porcentaje, nunca tu monto."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            Nuevo reto
          </Button>
        }
      />
      {list.data && visible.length === 0 ? (
        <EmptyState icon={PiggyBank} title="Todavía no tienes retos" description="Crea uno e invita a tus amigos: «Ahorrar S/ 200 en diciembre»." />
      ) : (
        visible.map((c) => (
          <Card key={c.id}>
            <CardHeader>
              <CardTitle className="text-base">{c.title}</CardTitle>
              <p className="text-xs text-muted-foreground">
                Meta {formatSoles(c.target)} · del {formatDate(c.startsOn)} al {formatDate(c.endsOn)} ·{' '}
                {c.finished ? 'Terminó' : c.daysLeft === 0 ? 'Termina hoy' : `Quedan ${c.daysLeft} días`}
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {c.myStatus === 'INVITED' && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-accent/30 p-3 text-sm">
                  <span className="flex-1">Te invitaron a este reto.</span>
                  <Button size="sm" disabled={busy === c.id} onClick={() => void respond(c, true)}>
                    Unirme
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy === c.id} onClick={() => void respond(c, false)}>
                    No, gracias
                  </Button>
                </div>
              )}
              <ul aria-label={`Avance en ${c.title}`} className="space-y-2.5">
                {c.members.map((m) => (
                  <li key={m.userId} className="text-sm">
                    <div className="flex justify-between gap-2">
                      <span className={cn(m.me && 'font-medium')}>
                        {m.me ? 'Tú' : m.name}
                        {m.status === 'INVITED' && <span className="text-muted-foreground"> (invitado)</span>}
                        {m.completed && ' 🏆'}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {m.me && m.saved !== null ? `${formatSoles(m.saved)} · ` : ''}
                        {m.percent} %
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <div className={cn('h-full rounded-full', m.completed ? 'bg-income' : 'bg-accent-ink')} style={{ width: `${Math.min(m.percent, 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))
      )}
      <Dialog open={creating} onOpenChange={setCreating}>
        {creating && (
          <NewSavingsChallenge
            onSaved={() => {
              setCreating(false)
              refresh()
            }}
          />
        )}
      </Dialog>
    </div>
  )
}

function NewSavingsChallenge({ onSaved }: { onSaved: () => void }) {
  const id = useId()
  const friends = useApiQuery(['friends'], (signal) => friendService.list(signal))
  const [title, setTitle] = useState('')
  const [target, setTarget] = useState('')
  const [endsOn, setEndsOn] = useState('')
  const [chosen, setChosen] = useState<number[]>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setPending(true)
    try {
      await challengeService.createSavings({ title: title.trim(), target: Number(target.replace(',', '.')), endsOn, friendIds: chosen })
      toast.success('Reto creado: les avisamos a tus amigos')
      onSaved()
    } catch (err) {
      setError(userMessage(toApiError(err)))
    }
    setPending(false)
  }

  const people = friends.data?.friends ?? []
  return (
    <FormDialogContent
      title="Nuevo reto de ahorro"
      description="Desde hoy hasta la fecha que elijas (de 7 a 92 días). Cuenta lo que entra menos lo que sale."
      formId={`${id}-form`}
      submitLabel="Crear reto"
      pendingLabel="Creando…"
      pending={pending}
      error={error}
      submitDisabled={chosen.length === 0}
    >
      <form id={`${id}-form`} noValidate onSubmit={(event) => void submit(event)}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`${id}-title`}>Nombre del reto</FieldLabel>
            <Input id={`${id}-title`} maxLength={80} placeholder="Ej.: Ahorrar S/ 200 en diciembre" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor={`${id}-target`}>Meta de cada uno</FieldLabel>
              <AmountInput id={`${id}-target`} value={target} onChange={(e) => setTarget(e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-end`}>Hasta</FieldLabel>
              <Input id={`${id}-end`} type="date" min={todayIso()} value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
            </Field>
          </div>
          <fieldset className="grid gap-1.5">
            <legend className="mb-1 text-sm font-medium">Invita a</legend>
            {people.length === 0 && <p className="text-sm text-muted-foreground">Primero agrega amigos.</p>}
            {people.map((p) => (
              <label key={p.userId} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={chosen.includes(p.userId)}
                  onChange={(e) => setChosen((list) => (e.target.checked ? [...list, p.userId] : list.filter((x) => x !== p.userId)))}
                />
                {p.name}
              </label>
            ))}
          </fieldset>
        </FieldGroup>
      </form>
    </FormDialogContent>
  )
}
