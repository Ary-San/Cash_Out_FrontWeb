import { useState } from 'react'
import { Link } from 'react-router'
import { HandCoins, MessageCircle, Plus, Trash2, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { formatDate, formatSoles } from '@/lib/format'
import { cn } from '@/lib/utils'
import { splitService } from '@/services/splitService'
import type { SplitBalance, SplitBill } from '@/types/splits'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { SplitBillDialog } from '@/components/splits/SplitBillDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * Las cuentas divididas con personas de fuera de la app: cuanto me debe (o le debo)
 * cada una, cada cuenta con sus partes, "Me pagó" y el recordatorio por WhatsApp.
 */
export default function SplitBillsPage() {
  const [version, setVersion] = useState(0)
  const bills = useApiQuery(['split-bills', version], (signal) => splitService.list(signal))
  const balances = useApiQuery(['split-balances', version], (signal) => splitService.balances(signal))
  const owed = useApiQuery(['split-owed', version], (signal) => splitService.owed(signal))
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<SplitBill | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const refresh = () => setVersion((n) => n + 1)

  const act = async (key: string, action: () => Promise<unknown>, done: string) => {
    setBusy(key)
    try {
      await action()
      toast.success(done)
      refresh()
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setBusy(null)
  }

  const list = bills.data ?? []
  const open = list.filter((b) => b.pending > 0)
  const closed = list.filter((b) => b.pending === 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cuentas compartidas"
        description="Lo que dividiste con otras personas: quién te debe, a quién le debes y lo que ya se pagó."
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            Nueva cuenta
          </Button>
        }
      />

      {owed.data && owed.data.some((o) => !o.settled) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">En cuentas de tus amigos</CardTitle>
          </CardHeader>
          <CardContent>
            <ul aria-label="En cuentas de tus amigos" className="divide-y">
              {owed.data
                .filter((o) => !o.settled)
                .map((o) => (
                  <li key={o.partId} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{o.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {o.kind === 'I_OWE' ? `Le debes ${formatSoles(o.amount)} a ${o.ownerName}` : `${o.ownerName} te debe ${formatSoles(o.amount)}`} · {formatDate(o.date)}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!o.canNudge || busy === `owed-${o.partId}`}
                      onClick={() =>
                        void act(`owed-${o.partId}`, () => splitService.nudge(o.partId), o.kind === 'I_OWE' ? `Le avisamos a ${o.ownerName}` : `Le recordamos a ${o.ownerName}`)
                      }
                    >
                      {o.kind === 'I_OWE' ? (o.canNudge ? 'Ya le pagué' : 'Avisado hoy') : o.canNudge ? 'Recordarle' : 'Recordado hoy'}
                    </Button>
                  </li>
                ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {bills.error && !bills.data ? (
        <ErrorState error={bills.error} onRetry={refresh} title="No pudimos cargar tus cuentas compartidas" />
      ) : !bills.data ? (
        <div className="h-48 animate-pulse rounded-2xl bg-muted" />
      ) : list.length === 0 ? (
        owed.data?.length ? null : (
        <EmptyState
          icon={HandCoins}
          title="Todavía no divides ninguna cuenta"
          description={'Crea una aquí o abre un gasto y toca "Dividir". Te avisamos cuánto te debe cada uno y te dejamos el recordatorio listo para WhatsApp.'}
          action={<Button onClick={() => setCreating(true)}>Dividir una cuenta</Button>}
        />
        )
      ) : (
        <>
          {balances.data && balances.data.length > 0 && <BalancesCard balances={balances.data} />}

          <section aria-labelledby="cuentas-pendientes" className="space-y-3">
            <h2 id="cuentas-pendientes" className="text-base font-medium">
              Con algo pendiente ({open.length})
            </h2>
            {open.length === 0 && <p className="text-sm text-muted-foreground">Todo está pagado. 🎉</p>}
            {open.map((bill) => (
              <BillCard key={bill.id} bill={bill} busy={busy} act={act} onDelete={() => setDeleting(bill)} />
            ))}
          </section>

          {closed.length > 0 && (
            <section aria-labelledby="cuentas-saldadas" className="space-y-3">
              <h2 id="cuentas-saldadas" className="text-base font-medium text-muted-foreground">
                Saldadas ({closed.length})
              </h2>
              {closed.map((bill) => (
                <BillCard key={bill.id} bill={bill} busy={busy} act={act} onDelete={() => setDeleting(bill)} />
              ))}
            </section>
          )}
        </>
      )}

      <SplitBillDialog
        open={creating}
        onOpenChange={setCreating}
        onSaved={() => {
          setCreating(false)
          refresh()
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(next) => !next && setDeleting(null)}
        title="¿Borrar esta cuenta compartida?"
        description="Se borra la cuenta y sus partes. Los gastos y reembolsos que ya se anotaron se quedan en tus movimientos."
        confirmLabel="Borrar cuenta"
        pending={busy === 'delete'}
        onConfirm={() =>
          deleting &&
          void act('delete', () => splitService.remove(deleting.id), 'Cuenta borrada').then(() => setDeleting(null))
        }
      />
    </div>
  )
}

function BalancesCard({ balances }: { balances: SplitBalance[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Por persona</CardTitle>
      </CardHeader>
      <CardContent>
        <ul aria-label="Saldos por persona" className="divide-y">
          {balances.map((b) => (
            <li key={`${b.name}-${b.phone ?? ''}`} className="flex flex-wrap items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{b.name}</span>
                <span className="text-xs text-muted-foreground">
                  {b.bills === 1 ? '1 cuenta' : `${b.bills} cuentas`}
                </span>
              </span>
              <span
                className={cn(
                  'text-sm font-semibold tabular-nums',
                  b.net > 0 ? 'text-income' : b.net < 0 ? 'text-destructive' : 'font-normal text-muted-foreground',
                )}
              >
                {b.net > 0
                  ? `Te debe ${formatSoles(b.net)}`
                  : b.net < 0
                    ? `Le debes ${formatSoles(Math.abs(b.net))}`
                    : `Están a mano (${formatSoles(b.owesMe)} y ${formatSoles(b.iOwe)})`}
              </span>
              {b.reminderUrl && (
                <Button asChild variant="outline" size="sm">
                  <a href={b.reminderUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle aria-hidden="true" />
                    Recordar
                  </a>
                </Button>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function BillCard({
  bill,
  busy,
  act,
  onDelete,
}: {
  bill: SplitBill
  busy: string | null
  act: (key: string, action: () => Promise<unknown>, done: string) => Promise<void>
  onDelete: () => void
}) {
  const payer = bill.parts.find((p) => p.payer)
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <CardTitle className="text-base">{bill.title}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {formatDate(bill.date)} · {bill.categoryName} · Total {formatSoles(bill.total)} · Tu parte {formatSoles(bill.myShare)}
            {bill.expenseId !== null && (
              <>
                {' · '}
                <Link to={`/movimientos/gastos/${bill.expenseId}`} className="underline underline-offset-4">
                  Ver el gasto
                </Link>
              </>
            )}
          </p>
        </div>
        <Button variant="ghost" size="icon" aria-label={`Borrar la cuenta ${bill.title}`} onClick={onDelete}>
          <Trash2 aria-hidden="true" />
        </Button>
      </CardHeader>
      <CardContent>
        {bill.paidByMe ? (
          <ul aria-label={`Partes de ${bill.title}`} className="divide-y">
            {bill.parts.map((part) => {
              const key = `part-${part.id}`
              const paid = part.status === 'PAID'
              return (
                <li key={part.id} className="flex flex-wrap items-center gap-2 py-2.5">
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">{part.name}</span>{' '}
                    <span className="tabular-nums text-muted-foreground">{formatSoles(part.share)}</span>
                  </span>
                  {paid ? (
                    <>
                      <Badge variant="secondary">Pagó</Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busy === key}
                        onClick={() => void act(key, () => splitService.setPaid(bill.id, part.id, false), `${part.name} vuelve a pendiente`)}
                      >
                        <Undo2 aria-hidden="true" />
                        Deshacer
                      </Button>
                    </>
                  ) : (
                    <>
                      {part.reminderUrl && (
                        <Button asChild variant="outline" size="sm">
                          <a href={part.reminderUrl} target="_blank" rel="noopener noreferrer" aria-label={`Recordarle a ${part.name} por WhatsApp`}>
                            <MessageCircle aria-hidden="true" />
                            WhatsApp
                          </a>
                        </Button>
                      )}
                      {part.share > 0 && (
                        <Button
                          size="sm"
                          disabled={busy === key}
                          onClick={() =>
                            void act(key, () => splitService.setPaid(bill.id, part.id, true), `Anotamos el reembolso de ${part.name}`)
                          }
                        >
                          Me pagó
                        </Button>
                      )}
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="flex-1">
              Pagó <strong>{payer?.name ?? 'otra persona'}</strong>.{' '}
              {bill.settled ? 'Ya le devolviste tu parte.' : `Le debes ${formatSoles(bill.myShare)}.`}
            </span>
            {bill.settled ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={busy === `bill-${bill.id}`}
                onClick={() => void act(`bill-${bill.id}`, () => splitService.setSettled(bill.id, false), 'Tu parte vuelve a pendiente')}
              >
                <Undo2 aria-hidden="true" />
                Deshacer
              </Button>
            ) : (
              <Button
                size="sm"
                disabled={busy === `bill-${bill.id}`}
                onClick={() => void act(`bill-${bill.id}`, () => splitService.setSettled(bill.id, true), 'Anotamos tu parte como gasto')}
              >
                Ya le pagué mi parte
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
