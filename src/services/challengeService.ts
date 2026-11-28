import { http } from '@/api/client'
import type { SavingsChallenge, SavingsChallengeRequest, UpDownChallenge, UpDownChoice } from '@/types/social'

/** Desafios de ¿Sube o baja? y retos de ahorro entre amigos. */
export const challengeService = {
  async list(signal?: AbortSignal): Promise<UpDownChallenge[]> {
    const { data } = await http.get<UpDownChallenge[]>('/challenges', { signal })
    return data
  },

  async get(id: number, signal?: AbortSignal): Promise<UpDownChallenge> {
    const { data } = await http.get<UpDownChallenge>(`/challenges/${id}`, { signal })
    return data
  },

  async create(friendId: number): Promise<UpDownChallenge> {
    const { data } = await http.post<UpDownChallenge>('/challenges', { friendId })
    return data
  },

  async answer(id: number, answers: UpDownChoice[]): Promise<UpDownChallenge> {
    const { data } = await http.post<UpDownChallenge>(`/challenges/${id}/answers`, { answers })
    return data
  },

  async decline(id: number): Promise<UpDownChallenge> {
    const { data } = await http.post<UpDownChallenge>(`/challenges/${id}/decline`)
    return data
  },

  async savings(signal?: AbortSignal): Promise<SavingsChallenge[]> {
    const { data } = await http.get<SavingsChallenge[]>('/savings-challenges', { signal })
    return data
  },

  async createSavings(request: SavingsChallengeRequest): Promise<SavingsChallenge> {
    const { data } = await http.post<SavingsChallenge>('/savings-challenges', request)
    return data
  },

  async respondSavings(id: number, accept: boolean): Promise<SavingsChallenge> {
    const { data } = await http.post<SavingsChallenge>(`/savings-challenges/${id}/respond`, { accept })
    return data
  },
}
