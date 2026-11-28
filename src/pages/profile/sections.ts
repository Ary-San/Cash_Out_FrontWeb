/**
 * Los apartados del perfil. Cada uno es su propia pagina (/perfil/<slug>) y en
 * /perfil queda un boton para cada uno. Aqui solo van los nombres, sin los
 * componentes, para que el router los use sin cargar las pantallas.
 */
export const PROFILE_SECTIONS = [
  { slug: 'datos', label: 'Datos personales', studentOnly: false },
  { slug: 'contrasena', label: 'Contraseña', studentOnly: false },
  { slug: 'dos-pasos', label: 'Verificación en dos pasos', studentOnly: false },
  { slug: 'sesiones', label: 'Sesiones activas', studentOnly: false },
  { slug: 'correos', label: 'Correos del banco', studentOnly: true },
  { slug: 'whatsapp', label: 'WhatsApp', studentOnly: true },
  { slug: 'atajo', label: 'Atajo de iPhone', studentOnly: true },
  { slug: 'eliminar-cuenta', label: 'Eliminar cuenta', studentOnly: false },
] as const

export type ProfileSectionSlug = (typeof PROFILE_SECTIONS)[number]['slug']

export function profileSection(slug: string | undefined) {
  return PROFILE_SECTIONS.find((section) => section.slug === slug)
}

/**
 * Antes todo estaba en /perfil y los avisos enlazaban a una parte con un ancla
 * (/perfil#perfil-sesiones). Esos enlaces siguen en notificaciones y correos ya
 * enviados: llevan al apartado que corresponde.
 */
export const LEGACY_ANCHORS: Record<string, ProfileSectionSlug> = {
  'perfil-cuenta': 'datos',
  'perfil-seguridad': 'contrasena',
  'perfil-2fa': 'dos-pasos',
  'perfil-sesiones': 'sesiones',
  'perfil-gmail': 'correos',
  'perfil-whatsapp': 'whatsapp',
  'perfil-registro-automatico': 'atajo',
  'perfil-baja': 'eliminar-cuenta',
}
