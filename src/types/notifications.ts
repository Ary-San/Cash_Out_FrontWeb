/** Un aviso del centro de avisos (la campanita). */
export interface AppNotification {
  id: number
  type: 'BUDGET' | 'SECURITY' | 'GOAL' | 'ORDER' | 'SOCIAL' | 'GENERAL'
  title: string
  body: string
  /** Ruta de la app a la que lleva ("/metas"); null si a ninguna. */
  link: string | null
  read: boolean
  /** ISO con desfase. */
  createdAt: string
}
