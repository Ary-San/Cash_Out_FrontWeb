import { Navigate, useLocation } from 'react-router'
import { KeyRound, Mail, MessageCircle, MonitorSmartphone, ShieldCheck, Smartphone, Trash2, UserRound } from 'lucide-react'
import { useApiQuery } from '@/hooks/useApiQuery'
import { useAuth } from '@/hooks/useAuth'
import { formatDateTime, formatServerDate } from '@/lib/format'
import { ROLE_LABEL } from '@/lib/users'
import { detectedService } from '@/services/detectedService'
import { whatsappService } from '@/services/whatsappService'
import type { User } from '@/types/auth'
import type { GmailStatus } from '@/types/detected'
import { PageHeader } from '@/components/layout/PageHeader'
import { UserAvatar } from '@/components/layout/UserAvatar'
import { ProfileMenuGroup, ProfileMenuLink, type MenuStatus } from '@/components/profile/ProfileMenu'
import { LEGACY_ANCHORS } from './sections'

/** Mi perfil: quien eres y un boton por apartado; cada uno abre su pagina (/perfil/sesiones...). */
export default function ProfilePage() {
  const { user } = useAuth()
  const { hash, search } = useLocation()
  // RequireAuth no deja llegar aqui sin sesion.
  if (!user) return null

  // La vuelta de Google al conectar Gmail llega a /perfil?gmail=...: la termina su apartado.
  if (new URLSearchParams(search).has('gmail')) return <Navigate to={`/perfil/correos${search}`} replace />
  const legacy = LEGACY_ANCHORS[hash.slice(1)]
  if (legacy) return <Navigate to={`/perfil/${legacy}`} replace />

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader title="Mi perfil" description="Tus datos, la seguridad de tu cuenta y lo que se anota solo." />
      <Identity user={user} />

      <ProfileMenuGroup id="perfil-grupo-cuenta" title="Cuenta">
        <ProfileMenuLink to="/perfil/datos" icon={UserRound} label="Datos personales" description="Nombre, foto y fecha de nacimiento" />
      </ProfileMenuGroup>

      <ProfileMenuGroup id="perfil-grupo-seguridad" title="Seguridad">
        <ProfileMenuLink
          to="/perfil/contrasena"
          icon={KeyRound}
          label="Contraseña"
          description={user.googleOnly ? 'Entras con Google: Cash-Out no guarda una contraseña tuya' : 'Al cambiarla, se cierran tus otras sesiones'}
          status={user.googleOnly ? { label: 'Google', on: false } : undefined}
        />
        <ProfileMenuLink
          to="/perfil/dos-pasos"
          icon={ShieldCheck}
          label="Verificación en dos pasos"
          description="Un código de tu app autenticadora al entrar"
          status={{ label: user.twoFactorEnabled ? 'Activa' : 'Inactiva', on: !!user.twoFactorEnabled }}
        />
        <ProfileMenuLink
          to="/perfil/sesiones"
          icon={MonitorSmartphone}
          label="Sesiones activas"
          description="Dónde está abierta tu cuenta; cierra las que no reconozcas"
        />
      </ProfileMenuGroup>

      {user.roles.includes('USER') && <AutoRegisterGroup />}

      <ProfileMenuGroup id="perfil-grupo-riesgo" title="Zona de riesgo" danger>
        <ProfileMenuLink
          to="/perfil/eliminar-cuenta"
          icon={Trash2}
          label="Eliminar cuenta"
          description="Se borran tu cuenta y todos tus datos. No se puede deshacer."
          danger
        />
      </ProfileMenuGroup>
    </div>
  )
}

function Identity({ user }: { user: User }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border bg-card p-4 sm:p-5">
      <UserAvatar user={user} className="size-14 sm:size-16" fallbackClassName="text-base font-medium" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-lg leading-tight font-medium">{user.name}</p>
        {/* El correo entero: el dominio tiene que verse. */}
        <p className="text-sm break-words text-muted-foreground">{user.email}</p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {user.roles.map((role) => (
            <span key={role} className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-ink">
              {ROLE_LABEL[role]}
            </span>
          ))}
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">Miembro desde el {formatServerDate(user.createdAt)}</span>
        </div>
      </div>
    </div>
  )
}

/** Solo para estudiantes: cada fila trae su estado (conectado, vinculado...) para no tener que entrar a verlo. */
function AutoRegisterGroup() {
  const gmail = useApiQuery(['gmail-status'], (signal) => detectedService.gmailStatus(signal))
  const whatsapp = useApiQuery(['whatsapp-status'], (signal) => whatsappService.status(signal))
  const token = useApiQuery(['ingest-token'], (signal) => detectedService.tokenStatus(signal))
  const mail = gmailRow(gmail.data)

  return (
    <ProfileMenuGroup id="perfil-grupo-registro" title="Registro automático">
      <ProfileMenuLink to="/perfil/correos" icon={Mail} label="Correos del banco" description={mail.description} status={mail.status} />
      <ProfileMenuLink
        to="/perfil/whatsapp"
        icon={MessageCircle}
        label="WhatsApp"
        description={whatsapp.data?.linked && whatsapp.data.phone ? `Anotas escribiendo desde ${whatsapp.data.phone}` : 'Escribe «taxi 12» por chat y se anota solo'}
        status={whatsapp.data ? { label: whatsapp.data.linked ? 'Vinculado' : 'Sin vincular', on: whatsapp.data.linked } : undefined}
      />
      <ProfileMenuLink
        to="/perfil/atajo"
        icon={Smartphone}
        label="Atajo de iPhone"
        description="Registra tus pagos con Apple Pay"
        status={token.data ? { label: token.data.active ? 'Activo' : 'Sin configurar', on: token.data.active } : undefined}
      />
    </ProfileMenuGroup>
  )
}

function gmailRow(state: GmailStatus | undefined): { description: string; status?: MenuStatus } {
  if (!state) return { description: 'Tus consumos del banco llegan solos a Movimientos' }
  if (!state.available) return { description: 'No disponible en este servidor por ahora' }
  if (!state.connected) return { description: 'Conecta Gmail para traer tus consumos del banco', status: { label: 'Sin conectar', on: false } }
  if (state.status === 'EXPIRED') return { description: 'Google ya no da permiso: vuelve a conectarlo', status: { label: 'Reconectar', on: false } }
  return {
    description: `Última lectura: ${state.lastCheckedAt ? formatDateTime(state.lastCheckedAt) : 'pendiente'}`,
    status: { label: 'Conectado', on: true },
  }
}
