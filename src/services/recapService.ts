import { http } from '@/api/client'
import type { MonthlyRecap } from '@/types/recap'

/** "Tu mes en Cash-Out": las cifras del mes y el resumen escrito por Claude. */
export const recapService = {
  async get(month: string, signal?: AbortSignal): Promise<MonthlyRecap> {
    const { data } = await http.get<MonthlyRecap>('/recaps', { params: { month }, signal })
    return data
  },

  /** Escribe (o reescribe, una vez al dia) el resumen. Tarda unos segundos. */
  async generate(month: string): Promise<MonthlyRecap> {
    const { data } = await http.post<MonthlyRecap>('/recaps', null, { params: { month }, timeout: 60_000 })
    return data
  },
}
