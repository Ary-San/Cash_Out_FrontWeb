import { useState } from 'react'
import { useParams } from 'react-router'
import { toast } from 'sonner'
import { ApiError, toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { formatDate } from '@/lib/format'
import { challengeStatus } from '@/lib/social'
import { cn } from '@/lib/utils'
import { parseId } from '@/lib/routeParams'
import { challengeService } from '@/services/challengeService'
import type { UpDownChallenge, UpDownChoice } from '@/types/social'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageLoader } from '@/components/feedback/PageLoader'
import { PageHeader } from '@/components/layout/PageHeader'
import { BackLink } from '@/components/navigation/BackLink'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

const CHOICES: { value: UpDownChoice; label: string }[] = [
  { value: 'UP', label: 'Sube' },
  { value: 'FLAT', label: 'Igual' },
  { value: 'DOWN', label: 'Baja' },
]
const LABEL: Record<UpDownChoice, string> = { UP: 'Subió', FLAT: 'Se quedó igual', DOWN: 'Bajó' }

/** Jugar un desafio (los 5 casos, una respuesta por caso) o ver como quedo. */
export default function ChallengePlayPage() {
  const id = parseId(useParams().id)
  const query = useApiQuery(['challenge', id], (signal) =>
    id ? challengeService.get(id, signal) : Promise.reject(new ApiError({ kind: 'http', status: 404 })),
  )
  const [answers, setAnswers] = useState<Partial<Record<number, UpDownChoice>>>({})
  const [result, setResult] = useState<UpDownChallenge | null>(null)
  const [busy, setBusy] = useState(false)

  if (query.error && !query.data) return <ErrorState error={query.error} onRetry={query.reload} title="No pudimos cargar el desafío" />
  if (!query.data) return <PageLoader label="Cargando el desafío…" />
  const challenge = result ?? query.data
  const playing = challenge.myTurn
  const complete = challenge.cases.every((c) => answers[c.id])

  const send = async () => {
    setBusy(true)
    try {
      const saved = await challengeService.answer(challenge.id, challenge.cases.map((c) => answers[c.id] as UpDownChoice))
      setResult(saved)
      toast.success(`Acertaste ${saved.myScore} de ${saved.cases.length}`)
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setBusy(false)
  }

  const decline = async () => {
    setBusy(true)
    try {
      setResult(await challengeService.decline(challenge.id))
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setBusy(false)
  }

  return (
    <div className="space-y-5">
      <BackLink to="/amigos/desafios">Volver a desafíos</BackLink>
      <PageHeader
        title={challenge.sentByMe ? `Contra ${challenge.opponentName}` : `${challenge.opponentName} te retó`}
        description={playing ? '¿El precio subió, se quedó igual (±2 %) o bajó el mes siguiente a la noticia?' : challengeStatus(challenge)}
      />

      <ol className="space-y-3">
        {challenge.cases.map((c, i) => {
          const mine = challenge.myAnswers?.[i] ?? answers[c.id]
          const theirs = challenge.theirAnswers?.[i]
          return (
            <li key={c.id}>
              <Card>
                <CardContent className="space-y-3">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Caso {i + 1} · {c.sector} · {formatDate(c.date)}
                    </p>
                    <p className="font-medium">{c.name.replace(/^./, (ch) => ch.toUpperCase())}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{c.context}</p>
                  </div>
                  {playing ? (
                    <div role="radiogroup" aria-label={`Tu respuesta para el caso ${i + 1}`} className="flex gap-2">
                      {CHOICES.map((choice) => (
                        <Button
                          key={choice.value}
                          type="button"
                          role="radio"
                          aria-checked={answers[c.id] === choice.value}
                          variant={answers[c.id] === choice.value ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setAnswers((prev) => ({ ...prev, [c.id]: choice.value }))}
                        >
                          {choice.label}
                        </Button>
                      ))}
                    </div>
                  ) : c.outcome ? (
                    <div className="space-y-1.5 text-sm">
                      <p>
                        <strong>{LABEL[c.outcome]}</strong> ({c.changePercent !== null && c.changePercent > 0 ? '+' : ''}
                        {c.changePercent?.toFixed(1)} %).{' '}
                        {mine && (
                          <span className={cn(mine === c.outcome ? 'text-income' : 'text-destructive')}>
                            Tú: {CHOICES.find((x) => x.value === mine)?.label}
                          </span>
                        )}
                        {theirs && (
                          <span className="text-muted-foreground">
                            {' · '}
                            {challenge.opponentName}: {CHOICES.find((x) => x.value === theirs)?.label}
                          </span>
                        )}
                      </p>
                      {c.lesson && <p className="text-muted-foreground">{c.lesson}</p>}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </li>
          )
        })}
      </ol>

      {playing && (
        <div className="flex flex-wrap gap-2">
          <Button disabled={!complete || busy} onClick={() => void send()}>
            Enviar mis respuestas
          </Button>
          {!challenge.sentByMe && (
            <Button variant="ghost" disabled={busy} onClick={() => void decline()}>
              Rechazar el desafío
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
