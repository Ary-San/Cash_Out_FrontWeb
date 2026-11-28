import { Award, EyeOff, Flame, Gamepad2, Trophy } from 'lucide-react'
import { formatTokens, initials } from '@/lib/format'
import type { SocialCard, TokenSource } from '@/types/social'
import { Card, CardContent } from '@/components/ui/card'

const SOURCES: { key: TokenSource; label: string }[] = [
  { key: 'MOVEMENTS', label: 'Anotando movimientos' },
  { key: 'GOALS', label: 'Metas cumplidas' },
  { key: 'GAMES', label: 'Minijuegos' },
  { key: 'PODIUMS', label: 'Podios en salas' },
  { key: 'RACES', label: 'Carreras' },
]

/**
 * La tarjeta social: fichas ganadas, racha, insignias y juegos. Es lo unico que ven
 * los amigos (nunca saldo, movimientos ni metas).
 */
export function SocialCardView({ card, mine = false }: { card: SocialCard; mine?: boolean }) {
  if (card.hidden) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 py-6 text-sm text-muted-foreground">
          <EyeOff className="size-5" aria-hidden="true" />
          {card.name} prefirió no mostrar su tarjeta.
        </CardContent>
      </Card>
    )
  }
  const sources = card.sources ?? ({} as Record<TokenSource, number>)
  const top = Math.max(1, ...SOURCES.map((s) => sources[s.key] ?? 0))

  return (
    <Card>
      <CardContent className="space-y-5">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent font-semibold text-accent-ink" aria-hidden="true">
            {initials(card.name)}
          </span>
          <div>
            <p className="font-medium">{mine ? 'Así te ven tus amigos' : card.name}</p>
            <p className="text-xs text-muted-foreground">Solo fichas ganadas, racha, insignias y juegos. Nunca tu saldo ni tus movimientos.</p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Fichas este mes" value={formatTokens(card.monthEarned)} />
          <Stat label="Fichas en total" value={formatTokens(card.totalEarned)} />
          <Stat label="Racha" value={`${card.streak} ${card.streak === 1 ? 'día' : 'días'}`} icon={<Flame className="size-4 text-accent-ink" aria-hidden="true" />} />
          <Stat label="Mejor racha" value={`${card.bestStreak} ${card.bestStreak === 1 ? 'día' : 'días'}`} />
        </dl>

        <section aria-label="De dónde salieron las fichas">
          <h3 className="mb-2 text-sm font-medium">De dónde salieron las fichas</h3>
          <ul className="space-y-2">
            {SOURCES.map((s) => {
              const value = sources[s.key] ?? 0
              return (
                <li key={s.key} className="grid grid-cols-[9rem_1fr_auto] items-center gap-3 text-sm" aria-label={`${s.label}: ${formatTokens(value)}`}>
                  <span className="text-muted-foreground">{s.label}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <span className="block h-full rounded-full bg-accent-ink" style={{ width: `${(value / top) * 100}%` }} />
                  </span>
                  <span className="tabular-nums">{formatTokens(value)}</span>
                </li>
              )
            })}
          </ul>
        </section>

        <section aria-label="Insignias">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
            <Award className="size-4" aria-hidden="true" />
            Insignias ({card.badges.length})
          </h3>
          {card.badges.length === 0 ? (
            <p className="text-sm text-muted-foreground">{mine ? 'Todavía no ganas ninguna: anota tu primer movimiento.' : 'Todavía no gana ninguna.'}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {card.badges.map((badge) => (
                <li key={badge.key} title={badge.description} className="rounded-full border bg-card px-3 py-1 text-[13px]">
                  <span className="font-medium">{badge.title}</span>
                  <span className="sr-only">: {badge.description}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Juegos">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium">
            <Gamepad2 className="size-4" aria-hidden="true" />
            Juegos
          </h3>
          <p className="mb-2 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Trophy className="size-4" aria-hidden="true" />
            {card.raceWins} {card.raceWins === 1 ? 'carrera ganada' : 'carreras ganadas'} · {card.podiums} {card.podiums === 1 ? 'podio' : 'podios'} en salas
          </p>
          {card.games.length > 0 && (
            <ul className="divide-y text-sm">
              {card.games.map((game) => (
                <li key={game.title} className="flex justify-between gap-3 py-1.5">
                  <span>{game.title}</span>
                  <span className="tabular-nums text-muted-foreground">
                    Mejor {game.bestScore} · {game.plays} {game.plays === 1 ? 'partida' : 'partidas'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>
    </Card>
  )
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 flex items-center gap-1.5 text-lg font-semibold tabular-nums">
        {icon}
        {value}
      </dd>
    </div>
  )
}
