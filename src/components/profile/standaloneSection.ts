import { createContext } from 'react'

/**
 * true cuando la seccion es la pagina entera (/perfil/sesiones): su titulo pasa a
 * ser el de la pagina, con el mismo estilo que las demas, en vez de un encabezado chico.
 */
export const StandaloneSection = createContext(false)
