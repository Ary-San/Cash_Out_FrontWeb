import type { UpDownChallenge } from '@/types/social'

/** En que va un desafio, en pocas palabras. */
export function challengeStatus(c: UpDownChallenge): string {
  if (c.status === 'DONE') return c.result === 'WON' ? `Ganaste ${c.myScore} a ${c.theirScore}` : c.result === 'LOST' ? `Perdiste ${c.myScore} a ${c.theirScore}` : `Empataron ${c.myScore} a ${c.theirScore}`
  if (c.status === 'DECLINED') return 'Lo rechazó'
  if (c.status === 'EXPIRED') return 'Venció sin terminar'
  return c.myTurn ? 'Te toca jugar' : `Esperando a ${c.opponentName}`
}
