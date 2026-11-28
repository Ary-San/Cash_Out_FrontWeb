import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import type { User } from '@/types/auth'
import { BackLink } from '@/components/navigation/BackLink'
import { AutoRegisterSection } from '@/components/profile/AutoRegisterSection'
import { DeactivateAccount } from '@/components/profile/DeactivateAccount'
import { GmailSection } from '@/components/profile/GmailSection'
import { GoogleOnlySecurity } from '@/components/profile/GoogleOnlySecurity'
import { PasswordForm } from '@/components/profile/PasswordForm'
import { ProfileForm } from '@/components/profile/ProfileForm'
import { SessionsSection } from '@/components/profile/SessionsSection'
import { StandaloneSection } from '@/components/profile/standaloneSection'
import { TwoFactorSection } from '@/components/profile/TwoFactorSection'
import { WhatsAppSection } from '@/components/profile/WhatsAppSection'
import { profileSection, type ProfileSectionSlug } from './sections'

/** Un apartado del perfil en su propia pagina: /perfil/sesiones, /perfil/correos... */
export default function ProfileSectionPage() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  if (!user) return null

  const section = profileSection(pathname.split('/').filter(Boolean).at(-1))
  // Correos, WhatsApp y el atajo son del registro automatico: solo para estudiantes.
  if (!section || (section.studentOnly && !user.roles.includes('USER'))) return <Navigate to="/perfil" replace />

  return (
    <div className="mx-auto w-full max-w-3xl space-y-3">
      <BackLink to="/perfil">Volver a mi perfil</BackLink>
      <StandaloneSection.Provider value={true}>{content(section.slug, user)}</StandaloneSection.Provider>
    </div>
  )
}

function content(slug: ProfileSectionSlug, user: User): ReactNode {
  switch (slug) {
    case 'datos':
      return <ProfileForm key={user.id} user={user} />
    case 'contrasena':
      return user.googleOnly ? <GoogleOnlySecurity email={user.email} /> : <PasswordForm email={user.email} twoFactor={!!user.twoFactorEnabled} />
    case 'dos-pasos':
      return <TwoFactorSection />
    case 'sesiones':
      return <SessionsSection />
    case 'correos':
      return <GmailSection />
    case 'whatsapp':
      return <WhatsAppSection />
    case 'atajo':
      return <AutoRegisterSection />
    case 'eliminar-cuenta':
      return <DeactivateAccount googleOnly={user.googleOnly} twoFactor={!!user.twoFactorEnabled} />
  }
}
