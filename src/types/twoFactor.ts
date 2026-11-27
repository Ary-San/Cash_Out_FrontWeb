/** GET /users/me/2fa */
export interface TwoFactorStatus {
  /** false si el servidor no tiene TOTP_KEY: no se puede activar. */
  available: boolean
  enabled: boolean
  /** Se genero el QR pero falta confirmar el primer codigo. */
  pending: boolean
  recoveryCodesLeft: number
}

/** POST /users/me/2fa/setup: lo que se agrega a la app autenticadora. */
export interface TwoFactorSetup {
  /** La clave en base32, en grupos de 4, para escribirla a mano. */
  secret: string
  /** otpauth://totp/...: lo que va en el QR. */
  otpauthUri: string
}

/** La prueba de identidad: contrasena (o Google si no tiene) y, si ya esta activa, el codigo. */
export interface TwoFactorProof {
  password?: string
  googleCredential?: string
  code?: string
}
