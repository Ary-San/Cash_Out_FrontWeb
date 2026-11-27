import { useCallback, useContext, useId, useState, type FormEvent, type ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { AuthContext } from '@/contexts/authContext'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

/**
 * Pide el codigo de la app autenticadora antes de crear un acceso que sobrevive a
 * las sesiones (vincular WhatsApp, crear el atajo, conectar Gmail). Solo si la
 * cuenta tiene verificacion en dos pasos; si no, no pregunta nada.
 *
 * ask() devuelve el codigo, undefined si no hacia falta, o null si se cancelo.
 */
export function useTwoFactorPrompt(): { ask: (action: string) => Promise<string | null | undefined>; dialog: ReactNode } {
  // Sin el proveedor (en pruebas de una seccion suelta) se comporta como una cuenta sin 2FA.
  const enabled = !!useContext(AuthContext)?.user?.twoFactorEnabled
  const [pending, setPending] = useState<{ action: string; resolve: (code: string | null) => void } | null>(null)
  const [code, setCode] = useState('')
  const id = useId()

  const ask = useCallback(
    (action: string) => (enabled ? new Promise<string | null>((resolve) => setPending({ action, resolve })) : Promise.resolve(undefined)),
    [enabled],
  )
  const finish = (value: string | null) => {
    pending?.resolve(value)
    setPending(null)
    setCode('')
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (code.trim()) finish(code.trim())
  }

  const dialog = (
    <Dialog open={pending !== null} onOpenChange={(open) => !open && finish(null)}>
      <DialogContent className="sm:max-w-sm">
        <form noValidate onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Confirma con tu código</DialogTitle>
            <DialogDescription>
              Para {pending?.action}, escribe el código de tu app autenticadora (o uno de recuperación). Así nadie con tu sesión prestada puede dejar un acceso abierto.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <label htmlFor={id} className="text-sm">Código</label>
            <Input id={id} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" maxLength={13} className="text-center font-mono text-lg tracking-[0.3em]" autoFocus />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => finish(null)}>Cancelar</Button>
            <Button type="submit" disabled={!code.trim()}>
              <ShieldCheck aria-hidden="true" />
              Confirmar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )

  return { ask, dialog }
}
