import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Bell, CheckCheck, Loader2, PiggyBank, ShieldAlert, Target, TrendingUp, UsersRound, type LucideIcon } from 'lucide-react'
import { toApiError, userMessage } from '@/api/errors'
import { usePolling } from '@/hooks/usePolling'
import { lastActive } from '@/lib/sessions'
import { cn } from '@/lib/utils'
import { notificationService } from '@/services/notificationService'
import type { AppNotification } from '@/types/notifications'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const ICONS: Record<AppNotification['type'], LucideIcon> = {
  BUDGET: PiggyBank,
  SECURITY: ShieldAlert,
  SOCIAL: UsersRound,
  GOAL: Target,
  ORDER: TrendingUp,
  GENERAL: Bell,
}

/** Cada cuanto se mira si hay avisos nuevos (solo el numero, que es liviano). */
const POLL_MS = 60_000

/**
 * La campanita: el numero de avisos sin leer y, al abrirla, los ultimos. Tocar uno
 * lo marca como leido y lleva a donde corresponde (el presupuesto, la meta, las
 * sesiones activas...).
 */
export function NotificationBell({ className }: { className?: string }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState<AppNotification[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refreshCount = useCallback(() => {
    notificationService.unread().then(setUnread).catch(() => undefined)
  }, [])
  useEffect(refreshCount, [refreshCount])
  usePolling(refreshCount, POLL_MS)

  useEffect(() => {
    if (!open) return
    let active = true
    notificationService
      .list()
      .then((page) => active && setItems(page.content))
      .catch((err: unknown) => active && setError(userMessage(toApiError(err))))
    return () => {
      active = false
    }
  }, [open])

  const openItem = async (item: AppNotification) => {
    if (!item.read) {
      setItems((list) => list?.map((n) => (n.id === item.id ? { ...n, read: true } : n)) ?? null)
      setUnread((n) => Math.max(0, n - 1))
      notificationService.markRead(item.id).catch(() => undefined)
    }
    if (item.link) {
      setOpen(false)
      navigate(item.link)
    }
  }

  const readAll = async () => {
    setItems((list) => list?.map((n) => ({ ...n, read: true })) ?? null)
    setUnread(0)
    await notificationService.markAllRead().catch(() => undefined)
  }

  const label = unread > 0 ? `Avisos: ${unread} sin leer` : 'Avisos'

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setError(null)
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} className={cn('relative', className)}>
          <Bell aria-hidden="true" />
          {unread > 0 && (
            <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white tabular-nums">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b px-3.5 py-2.5">
          <p className="text-sm font-medium">Avisos</p>
          <Button variant="ghost" size="sm" disabled={!items?.some((n) => !n.read)} onClick={() => void readAll()}>
            <CheckCheck aria-hidden="true" />
            Marcar todo como leído
          </Button>
        </div>
        {error ? (
          <p className="px-3.5 py-4 text-sm text-destructive">{error}</p>
        ) : !items ? (
          <p className="flex items-center gap-2 px-3.5 py-4 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Cargando…
          </p>
        ) : items.length === 0 ? (
          <p className="px-3.5 py-6 text-center text-sm text-muted-foreground">No tienes avisos todavía. Aquí aparecerán tus presupuestos, metas cumplidas e inicios de sesión nuevos.</p>
        ) : (
          <ul aria-label="Avisos" className="max-h-[22rem] divide-y overflow-y-auto">
            {items.map((item) => {
              const Icon = ICONS[item.type]
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void openItem(item)}
                    className={cn('flex w-full gap-3 px-3.5 py-3 text-left hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none', !item.read && 'bg-accent/40')}
                  >
                    <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg', item.type === 'SECURITY' ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground')}>
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-2">
                        <span className={cn('flex-1 text-sm', !item.read && 'font-medium')}>{item.title}</span>
                        {!item.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent-ink" aria-label="Sin leer" />}
                      </span>
                      <span className="mt-0.5 block text-[13px] text-muted-foreground">{item.body}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">{lastActive(item.createdAt).replace(/^./, (c) => c.toUpperCase())}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
