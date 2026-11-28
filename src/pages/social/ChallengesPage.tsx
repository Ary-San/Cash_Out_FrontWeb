import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Swords } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { challengeService } from '@/services/challengeService'
import { friendService } from '@/services/friendService'
import { challengeStatus } from '@/lib/social'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { BackLink } from '@/components/navigation/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

/** Desafios de ¿Sube o baja? entre amigos: los dos juegan los mismos 5 casos, cada uno cuando pueda. */
export default function ChallengesPage() {
  const navigate = useNavigate()
  const list = useApiQuery(['challenges'], (signal) => challengeService.list(signal))
  const friends = useApiQuery(['friends'], (signal) => friendService.list(signal))
  const [friendId, setFriendId] = useState('')
  const [busy, setBusy] = useState(false)

  const create = async () => {
    setBusy(true)
    try {
      const challenge = await challengeService.create(Number(friendId))
      toast.success(`Desafío enviado a ${challenge.opponentName}. Juega tu parte ahora.`)
      navigate(`/amigos/desafios/${challenge.id}`)
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setBusy(false)
  }

  if (list.error && !list.data) return <ErrorState error={list.error} onRetry={list.reload} title="No pudimos cargar tus desafíos" />
  const people = friends.data?.friends ?? []

  return (
    <div className="space-y-6">
      <BackLink to="/amigos">Volver a amigos</BackLink>
      <PageHeader title="Desafíos" description="Reta a un amigo a ¿Sube o baja? con los mismos 5 casos. Cada uno juega cuando pueda, hasta 7 días." />

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <label htmlFor="challenge-friend" className="mb-1.5 block text-sm font-medium">
              ¿A quién retas?
            </label>
            <Select value={friendId} onValueChange={setFriendId} disabled={people.length === 0}>
              <SelectTrigger id="challenge-friend" className="w-full">
                <SelectValue placeholder={people.length === 0 ? 'Primero agrega amigos' : 'Elige un amigo'} />
              </SelectTrigger>
              <SelectContent>
                {people.map((p) => (
                  <SelectItem key={p.userId} value={String(p.userId)}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button disabled={!friendId || busy} onClick={() => void create()}>
            <Swords aria-hidden="true" />
            Desafiar
          </Button>
        </CardContent>
      </Card>

      {list.data && list.data.length === 0 ? (
        <EmptyState icon={Swords} title="Todavía no hay desafíos" description="Elige un amigo arriba y lánzale el primero." />
      ) : (
        <ul aria-label="Tus desafíos" className="space-y-2">
          {(list.data ?? []).map((c) => (
            <li key={c.id}>
              <Link
                to={`/amigos/desafios/${c.id}`}
                className="flex items-center gap-3 rounded-xl border bg-card p-4 text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex-1">
                  <span className="font-medium">{c.sentByMe ? `Retaste a ${c.opponentName}` : `${c.opponentName} te retó`}</span>
                  <span className="block text-xs text-muted-foreground">{challengeStatus(c)}</span>
                </span>
                {c.status === 'PENDING' && c.myTurn && <Badge>Te toca</Badge>}
                {c.result === 'WON' && <Badge variant="secondary">Ganaste</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
