export interface RecapCategory {
  category: string
  name: string
  spent: number
  /** % del gasto del mes. */
  share: number
  previous: number
  /** % de cambio frente al mes anterior; null si el mes anterior no gasto en eso. */
  change: number | null
  budget: number | null
  overBudget: boolean
}

/** Las cifras del mes: las calcula el backend, no Claude. */
export interface RecapFacts {
  month: string
  income: number
  expense: number
  net: number
  savedPercent: number | null
  movements: number
  previousIncome: number
  previousExpense: number
  categories: RecapCategory[]
  goalsCompleted: number
  goalsInProgress: number
  tokensEarned: number
  badges: string[]
}

export interface RecapText {
  headline: string
  paragraphs: string[]
  tip: string
  generatedAt: string
}

export interface MonthlyRecap {
  month: string
  facts: RecapFacts
  recap: RecapText | null
  canGenerate: boolean
  /** Claude esta configurado. */
  available: boolean
}
