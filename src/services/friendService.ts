import { http } from '@/api/client'
import type { FriendsList, RoomGame, SocialCard, SocialMe, WeeklyRanking } from '@/types/social'

/** Amigos, la tarjeta social y el ranking semanal. */
export const friendService = {
  async me(signal?: AbortSignal): Promise<SocialMe> {
    const { data } = await http.get<SocialMe>('/friends/me', { signal })
    return data
  },

  async setVisible(visible: boolean): Promise<SocialMe> {
    const { data } = await http.put<SocialMe>('/friends/me/visibility', { visible })
    return data
  },

  async list(signal?: AbortSignal): Promise<FriendsList> {
    const { data } = await http.get<FriendsList>('/friends', { signal })
    return data
  },

  async ranking(signal?: AbortSignal): Promise<WeeklyRanking> {
    const { data } = await http.get<WeeklyRanking>('/friends/ranking', { signal })
    return data
  },

  async request(code: string): Promise<FriendsList> {
    const { data } = await http.post<FriendsList>('/friends/requests', { code })
    return data
  },

  async accept(requestId: number): Promise<FriendsList> {
    const { data } = await http.post<FriendsList>(`/friends/requests/${requestId}/accept`)
    return data
  },

  async reject(requestId: number): Promise<FriendsList> {
    const { data } = await http.post<FriendsList>(`/friends/requests/${requestId}/reject`)
    return data
  },

  async card(userId: number, signal?: AbortSignal): Promise<SocialCard> {
    const { data } = await http.get<SocialCard>(`/friends/${userId}/card`, { signal })
    return data
  },

  /** Eliminar a un amigo o cancelar una solicitud que mandé. */
  async remove(userId: number): Promise<FriendsList> {
    const { data } = await http.delete<FriendsList>(`/friends/${userId}`)
    return data
  },

  /** Invita amigos a una sala que ya existe: les llega un aviso con el enlace. */
  async inviteToRoom(game: RoomGame, code: string, friendIds: number[]): Promise<number> {
    const { data } = await http.post<{ invited: number }>('/friends/room-invites', { game, code, friendIds })
    return data.invited
  },

  async block(userId: number): Promise<FriendsList> {
    const { data } = await http.post<FriendsList>(`/friends/${userId}/block`)
    return data
  },
}
