import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError, userMessage } from '@/api/errors'
import { useApiQuery } from '@/hooks/useApiQuery'
import { friendService } from '@/services/friendService'
import type { RoomGame } from '@/types/social'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/** "Invitar amigos" en la sala: les llega un aviso con el enlace para entrar. */
export function InviteFriendsButton({ game, code }: { game: RoomGame; code: string }) {
  const [open, setOpen] = useState(false)
  const friends = useApiQuery(['friends', open], (signal) => (open ? friendService.list(signal) : Promise.resolve(null)))
  const [chosen, setChosen] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const people = friends.data?.friends ?? []

  const send = async () => {
    setBusy(true)
    try {
      const invited = await friendService.inviteToRoom(game, code, chosen)
      toast.success(invited === 1 ? 'Invitación enviada' : `Invitaste a ${invited} amigos`)
      setChosen([])
      setOpen(false)
    } catch (err) {
      toast.error(userMessage(toApiError(err)))
    }
    setBusy(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <UserPlus aria-hidden="true" />
          Invitar amigos
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-3">
        <p className="text-sm font-medium">Invitar a la sala {code}</p>
        {friends.data && people.length === 0 && <p className="text-sm text-muted-foreground">Todavía no tienes amigos en Cash-Out.</p>}
        <div className="max-h-56 space-y-1.5 overflow-y-auto">
          {people.map((p) => (
            <label key={p.userId} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={chosen.includes(p.userId)}
                onChange={(e) => setChosen((list) => (e.target.checked ? [...list, p.userId] : list.filter((x) => x !== p.userId)))}
              />
              {p.name}
            </label>
          ))}
        </div>
        <Button size="sm" className="w-full" disabled={chosen.length === 0 || busy} onClick={() => void send()}>
          Enviar invitación
        </Button>
      </PopoverContent>
    </Popover>
  )
}
