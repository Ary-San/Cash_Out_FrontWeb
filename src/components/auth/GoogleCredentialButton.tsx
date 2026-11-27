import { useEffect, useRef, useState } from 'react'
import { googleClientId, loadGoogleIdentity } from '@/lib/googleIdentity'

interface GoogleCredentialButtonProps {
  /** Lo que devuelve Google: un ID token recien emitido. */
  onCredential(credential: string): void
  disabled?: boolean
}

/**
 * El boton oficial de Google que solo entrega el credential a quien lo pide, sin
 * abrir sesion.
 *
 * Lo usa la confirmacion de las acciones que no se pueden deshacer en una cuenta
 * que entra con Google: ahi no hay contrasena que pedir, asi que la prueba de que
 * es su dueno es volver a pasar por Google en ese momento. GoogleSignIn, en
 * cambio, entra a la aplicacion con lo que recibe.
 */
export function GoogleCredentialButton({ onCredential, disabled = false }: GoogleCredentialButtonProps) {
  const clientId = googleClientId()
  const slot = useRef<HTMLDivElement>(null)
  const [unavailable, setUnavailable] = useState(false)
  // El callback de Google se registra una vez; asi siempre llama a la version actual.
  const handler = useRef(onCredential)
  useEffect(() => {
    handler.current = onCredential
  })

  useEffect(() => {
    if (!clientId) return
    let active = true
    loadGoogleIdentity()
      .then((google) => {
        if (!active || !slot.current) return
        google.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          auto_select: false,
          itp_support: true,
          callback: ({ credential }) => handler.current(credential),
        })
        slot.current.replaceChildren()
        // El tema se lee de la clase que pone ThemeProvider, no del contexto: este
        // boton vive dentro de un dialogo que se abre y se cierra, asi que basta
        // mirarlo al montar y asi no obliga a tener el provider para renderizarlo.
        const dark = document.documentElement.classList.contains('dark')
        google.renderButton(slot.current, {
          type: 'standard',
          theme: dark ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'center',
          width: Math.min(400, Math.max(200, slot.current.clientWidth)),
          locale: 'es',
        })
      })
      .catch(() => active && setUnavailable(true))
    return () => {
      active = false
    }
  }, [clientId])

  if (!clientId || unavailable) {
    return <p className="text-xs text-muted-foreground">No pudimos cargar el botón de Google. Inténtalo más tarde.</p>
  }

  return (
    // El boton es un iframe de Google con documento claro; con el mismo esquema que su contenido queda transparente.
    <div
      ref={slot}
      className="flex w-full justify-center"
      style={{ colorScheme: 'light', pointerEvents: disabled ? 'none' : undefined, opacity: disabled ? 0.5 : 1 }}
      aria-disabled={disabled}
    />
  )
}
