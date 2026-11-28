import { http } from '@/api/client'
import type { EngineComparison, FeedbackVerdict, Subscription, SubscriptionList, SubscriptionScan } from '@/types/subscriptions'

/** Las suscripciones: de los correos (a pedido) y de cobros repetidos en los movimientos. */
export const subscriptionService = {
  async list(signal?: AbortSignal): Promise<SubscriptionList> {
    const { data } = await http.get<SubscriptionList>('/subscriptions', { signal })
    return data
  },

  /** Busca en Gmail los ultimos 3, 6 o 12 meses. Tarda: lee y clasifica varios correos. */
  async scan(months: 3 | 6 | 12): Promise<SubscriptionScan> {
    const { data } = await http.post<SubscriptionScan>('/subscriptions/scan', null, { params: { months }, timeout: 120_000 })
    return data
  },

  async markCancelled(id: number): Promise<Subscription> {
    const { data } = await http.post<Subscription>(`/subscriptions/${id}/cancelled`)
    return data
  },

  async dismiss(id: number): Promise<void> {
    await http.post(`/subscriptions/${id}/dismiss`)
  },

  /** "Es una suscripción", "Es una compra única" o "No estoy seguro". Una compra única desaparece de la lista. */
  async feedback(id: number, verdict: FeedbackVerdict): Promise<Subscription | null> {
    const { data, status } = await http.post<Subscription>(`/subscriptions/${id}/feedback`, { verdict })
    return status === 204 ? null : data
  },

  /** Que haria el motor nuevo (en prueba) frente al de ahora, en la ultima busqueda. */
  async comparison(signal?: AbortSignal): Promise<EngineComparison> {
    const { data } = await http.get<EngineComparison>('/subscriptions/engine/comparison', { signal })
    return data
  },
}
