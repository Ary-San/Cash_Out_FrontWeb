export type SubscriptionStatus = 'ACTIVE' | 'MAYBE_EXPIRED' | 'CANCELLED' | 'PAYMENT_FAILED'
export type SubscriptionPeriod = 'MONTHLY' | 'YEARLY' | 'WEEKLY' | 'QUARTERLY' | 'SEMIANNUAL' | 'UNKNOWN'
/** El estado de la relacion (motor nuevo), aparte del cobro. */
export type SubscriptionLifecycle = 'ACTIVE' | 'CANCELLED' | 'EXPIRED' | 'POSSIBLY_EXPIRED' | 'UNKNOWN'
/** El estado del ultimo cobro: una suscripcion activa puede tener el pago rechazado. */
export type SubscriptionBilling = 'PAID' | 'PAYMENT_FAILED' | 'PAST_DUE' | 'TRIAL' | 'UNKNOWN'
export type SubscriptionEngine = 'LEGACY' | 'SHADOW' | 'SIE'
export type FeedbackVerdict = 'IS_SUBSCRIPTION' | 'ONE_TIME' | 'NOT_SURE'

/** Una prueba de por que se detecto: una cita corta del correo o un calculo (cobros que se repiten). */
export interface SubscriptionProof {
  type: string
  quote: string | null
  date: string | null
  source: 'EMAIL' | 'RULE' | 'MOVEMENT' | string
  messageId: string | null
}

export interface Subscription {
  id: number
  service: string
  amount: number | null
  currency: 'PEN' | 'USD'
  period: SubscriptionPeriod
  lastChargeDate: string | null
  nextExpectedDate: string | null
  status: SubscriptionStatus
  /** De donde salio: los correos o cobros repetidos en los movimientos. */
  source: 'EMAIL' | 'MOVEMENTS'
  evidence: number
  /** El ultimo correo o movimiento, aunque no sea un cobro. */
  lastEvent: 'CHARGE' | 'RENEWAL_NOTICE' | 'TRIAL_END' | 'PAYMENT_FAILED' | 'CANCELLED' | null
  lastEventDate: string | null
  product?: string | null
  /** Una suscripcion o un pago fijo de un servicio (luz, internet). */
  kind?: 'SUBSCRIPTION' | 'RECURRING_BILL'
  lifecycle?: SubscriptionLifecycle | null
  billing?: SubscriptionBilling | null
  confidence?: number | null
  confidenceLevel?: 'HIGH' | 'MEDIUM' | 'LOW' | null
  /** No hay pruebas suficientes: la persona tiene que confirmarla. */
  requiresReview?: boolean
  userConfirmed?: boolean
  accessUntil?: string | null
  trialEnds?: string | null
  engine?: 'LEGACY' | 'SIE'
  proofs?: SubscriptionProof[]
}

export interface SubscriptionList {
  subscriptions: Subscription[]
  /** Lo que se va al mes en soles (las anuales divididas entre 12), de las confirmadas. */
  monthlyPen: number
  yearlyPen: number
  monthlyUsd: number
  /** Los pagos fijos de servicios, aparte. */
  billsMonthlyPen?: number
  engine?: SubscriptionEngine
}

export interface SubscriptionScan {
  mailsRead: number
  found: number
  engine?: SubscriptionEngine
}

export interface EngineComparisonLine {
  service: string
  detail: string | null
}

/** Lo que el motor nuevo haria (en sombra) frente al anterior, en la ultima busqueda. */
export interface EngineComparison {
  mode: SubscriptionEngine
  lastRun: string | null
  agreed: EngineComparisonLine[]
  onlyLegacy: EngineComparisonLine[]
  onlySie: EngineComparisonLine[]
  probable: EngineComparisonLine[]
  mergedDuplicates: number
}
