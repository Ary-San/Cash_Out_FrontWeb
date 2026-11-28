import type { RecapFacts } from '@/types/recap'

/**
 * El texto para compartir "Tu mes": sin montos, solo porcentajes y logros, para
 * que se pueda mandar a un amigo o subir a una historia sin mostrar la plata.
 */
export function recapShareText(facts: RecapFacts, monthName: string): string {
  const lines = [`Mi ${monthName} en Cash-Out:`]
  if (facts.savedPercent !== null && facts.savedPercent > 0) lines.push(`💰 Ahorré el ${facts.savedPercent} % de lo que entró`)
  const top = facts.categories[0]
  if (top) lines.push(`📊 Donde más gasté: ${top.name} (${top.share} %)`)
  if (facts.goalsCompleted > 0) lines.push(`🎯 Cumplí ${facts.goalsCompleted === 1 ? 'una meta' : `${facts.goalsCompleted} metas`}`)
  if (facts.badges.length > 0) lines.push(`🏅 Gané ${facts.badges.length === 1 ? 'la insignia' : 'las insignias'} ${facts.badges.join(', ')}`)
  return lines.join('\n')
}
