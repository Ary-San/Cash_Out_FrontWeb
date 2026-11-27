import { formatTokens } from '@/lib/format'
import { cn } from '@/lib/utils'

/** El podio de las salas por puntos (Sube o baja y Arma tu portafolio); hace falta al menos otro jugador. */
const ROOM_PODIUM = [30, 20, 10] as const
const ROOM_PRIZE_MIN_PLAYERS = 2

/** Lo que gano el jugador al terminar una sala por puntos. */
export function RoomPrize({ prize, players }: { prize: number; players: number }) {
  const alone = players < ROOM_PRIZE_MIN_PLAYERS
  return (
    <div className={cn('rounded-xl border p-5 text-center', prize > 0 && 'border-gain/40 bg-gain/10')}>
      <p className="text-sm text-muted-foreground">
        {prize > 0
          ? 'Ganaste por tu puesto'
          : alone
            ? `Jugaste solo: el podio gana fichas desde ${ROOM_PRIZE_MIN_PLAYERS} jugadores`
            : `Esta vez no entraste al podio (${ROOM_PODIUM.join(' / ')} fichas)`}
      </p>
      <p className={cn('mt-1 font-display text-4xl', prize > 0 && 'text-gain')}>{prize > 0 ? `+${formatTokens(prize)}` : '0 fichas'}</p>
    </div>
  )
}
