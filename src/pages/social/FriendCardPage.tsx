import { Link, useParams } from 'react-router'
import { SearchX } from 'lucide-react'
import { ApiError } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { parseId } from '@/lib/routeParams'
import { friendService } from '@/services/friendService'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { PageLoader } from '@/components/feedback/PageLoader'
import { PageHeader } from '@/components/layout/PageHeader'
import { BackLink } from '@/components/navigation/BackLink'
import { SocialCardView } from '@/components/social/SocialCardView'
import { Button } from '@/components/ui/button'

/** La tarjeta social de un amigo. Si ya no son amigos, no se ve nada. */
export default function FriendCardPage() {
  const id = parseId(useParams().id)
  const card = useApiQuery(['friend-card', id], (signal) =>
    id ? friendService.card(id, signal) : Promise.reject(new ApiError({ kind: 'http', status: 404 })),
  )

  if (card.error?.status === 404) {
    return (
      <EmptyState
        icon={SearchX}
        title="No encontramos a este amigo"
        description="Puede que ya no sean amigos o que el enlace no sea correcto."
        action={
          <Button asChild variant="outline">
            <Link to="/amigos">Volver a amigos</Link>
          </Button>
        }
      />
    )
  }
  if (card.error && !card.data) return <ErrorState error={card.error} onRetry={card.reload} title="No pudimos cargar la tarjeta" />
  if (!card.data) return <PageLoader label="Cargando la tarjeta…" />

  return (
    <div className="space-y-4">
      <BackLink to="/amigos">Volver a amigos</BackLink>
      <PageHeader title={card.data.name} description="Su tarjeta: fichas ganadas, racha, insignias y juegos." />
      <SocialCardView card={card.data} />
    </div>
  )
}
