export type Role = 'GUEST' | 'USER' | 'ADMIN'

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED'

/** UserResponse */
export interface User {
  id: number
  name: string
  email: string
  roles: Role[]
  status: UserStatus
  /** yyyy-MM-dd */
  birthDate: string | null
  createdAt: string
  /** Cuando cambio la foto de perfil; no viene si no tiene. */
  avatarUpdatedAt?: string
  /** Creada con Google: solo entra con Google y no hay contrasena que cambiar. */
  googleOnly: boolean
  googleLinked: boolean
  /** Confirmo su correo con el enlace, o entro con Google. */
  emailVerified: boolean
  /** Pide el codigo de la app autenticadora al entrar. */
  twoFactorEnabled?: boolean
}

/** Respuesta de login, registro y refresh. El token de refresco no llega: va en una cookie HttpOnly. */
export interface AuthResponse {
  accessToken: string
  tokenType: string
  /** Segundos. */
  expiresIn: number
  user: User
}

/**
 * La contrasena (o Google) estaba bien, pero la cuenta tiene verificacion en dos
 * pasos: todavia no hay sesion, solo el desafio para mandar con el codigo.
 */
export interface TwoFactorChallenge {
  twoFactorRequired: true
  twoFactorChallenge: string
}

export function isTwoFactorChallenge(value: unknown): value is TwoFactorChallenge {
  return typeof value === 'object' && value !== null && (value as TwoFactorChallenge).twoFactorRequired === true
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  name: string
  email: string
  password: string
  /** yyyy-MM-dd */
  birthDate?: string
}

export interface UpdateUserRequest {
  name?: string
  birthDate?: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  /** El codigo de la app autenticadora, si la cuenta tiene verificacion en dos pasos. */
  twoFactorCode?: string
}

/**
 * La prueba de identidad para eliminar la cuenta. Cada cuenta manda la que tiene:
 * la contrasena, o el credential de Google si entra con Google.
 */
export interface DeleteAccountRequest {
  password?: string
  googleCredential?: string
  /** El codigo de la app autenticadora, si la cuenta tiene verificacion en dos pasos. */
  twoFactorCode?: string
}

/** Registro con verificacion obligatoria: hay cuenta, pero no sesion hasta abrir el enlace del correo. */
export interface PendingVerification {
  user: User
  emailVerificationRequired: true
}

export interface RegisterResult {
  user: User
  /** true: se mando el enlace y todavia no hay sesion. */
  verificationRequired: boolean
}
