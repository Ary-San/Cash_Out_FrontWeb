export const EXPENSE_CATEGORIES = [
  'FOOD',
  'TRANSPORT',
  'SERVICES',
  'EDUCATION',
  'LEISURE',
  'HEALTH',
  'OTHER',
] as const

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

/** ExpenseResponse */
export interface Expense {
  id: number
  category: ExpenseCategory
  amount: number
  /** yyyy-MM-dd */
  date: string
  description: string | null
  createdAt: string
  /** 'USD' si se pago en dolares: amount sigue en soles y esto es lo pagado. */
  /** Fichas que gano al anotarlo; solo viene al crear. */
  tokensEarned?: number | null
  originalCurrency?: 'USD' | null
  originalAmount?: number | null
  exchangeRate?: number | null
}

/** ExpenseRequest */
export interface ExpenseInput {
  category: ExpenseCategory
  amount: number
  date: string
  description: string | null
}

/** IncomeResponse */
export interface Income {
  id: number
  amount: number
  source: string
  /** yyyy-MM-dd */
  date: string
  description: string | null
  createdAt: string
  /** Fichas que gano al anotarlo; solo viene al crear. */
  tokensEarned?: number | null
}

/** IncomeRequest */
export interface IncomeInput {
  amount: number
  source: string
  date: string
  description: string | null
}

export interface MovementFilters {
  search?: string
  from?: string
  to?: string
}

export interface ExpenseFilters extends MovementFilters {
  category?: ExpenseCategory
  /** USD: los pagados en dolares; PEN: los demas. */
  currency?: 'PEN' | 'USD'
}

/** MovementResponse: un ingreso o un gasto en el listado unificado. */
export interface Movement {
  /** Unico solo junto con `kind`: cada tabla tiene su propia secuencia. */
  id: number
  kind: 'INCOME' | 'EXPENSE'
  /** Fuente del ingreso o descripcion del gasto (puede faltar). */
  label: string | null
  /** Solo en gastos. */
  category: ExpenseCategory | null
  amount: number
  date: string
  createdAt: string
  /** 'USD' si el gasto se pago en dolares (amount sigue en soles). */
  originalCurrency?: 'USD' | null
  originalAmount?: number | null
}

/** MonthlyFlowsResponse: ingresos y gastos sumados por mes, con los meses vacios en cero. */
export interface MonthlyFlows {
  /** yyyy-MM */
  from: string
  to: string
  months: MonthlyFlow[]
  totalIncome: number
  totalExpense: number
  totalNet: number
}

export interface MonthlyFlow {
  /** yyyy-MM */
  month: string
  income: number
  expense: number
  /** Ingresos menos gastos del mes: lo que se ahorro. */
  net: number
}
