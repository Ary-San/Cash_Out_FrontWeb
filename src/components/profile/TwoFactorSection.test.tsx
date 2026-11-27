import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { AuthContext, type AuthContextValue } from '@/contexts/authContext'
import { twoFactorService } from '@/services/twoFactorService'
import type { User } from '@/types/auth'
import { TwoFactorStep } from '@/components/auth/TwoFactorStep'
import { TwoFactorSection } from './TwoFactorSection'

vi.mock('@/services/twoFactorService', () => ({
  twoFactorService: { status: vi.fn(), setup: vi.fn(), enable: vi.fn(), disable: vi.fn(), regenerate: vi.fn() },
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const ana: User = {
  id: 1,
  name: 'Ana',
  email: 'ana@utec.edu.pe',
  roles: ['USER'],
  status: 'ACTIVE',
  birthDate: null,
  createdAt: '2026-10-03T18:47:00',
  googleOnly: false,
  googleLinked: false,
  emailVerified: true,
}
const CODES = ['AAAAA-BBBBB', 'CCCCC-DDDDD', 'EEEEE-FFFFF', 'GGGGG-HHHHH', 'JJJJJ-KKKKK', 'MMMMM-NNNNN', 'PPPPP-QQQQQ', 'RRRRR-SSSSS', 'TTTTT-UUUUU', 'VVVVV-WWWWW']

function withAuth(node: React.ReactNode, overrides: Partial<AuthContextValue> = {}) {
  const auth: AuthContextValue = {
    status: 'authenticated',
    user: ana,
    endReason: null,
    login: vi.fn(),
    register: vi.fn(),
    loginWithGoogle: vi.fn(),
    verifyEmail: vi.fn(),
    twoFactorChallenge: null,
    completeTwoFactor: vi.fn(),
    cancelTwoFactor: vi.fn(),
    logout: vi.fn(async () => {}),
    updateUser: vi.fn(),
    retryRestore: vi.fn(),
    hasRole: () => true,
    ...overrides,
  }
  render(<AuthContext.Provider value={auth}>{node}</AuthContext.Provider>)
  return auth
}

describe('Verificación en dos pasos: activar', () => {
  beforeEach(() => vi.clearAllMocks())

  it('contraseña, QR con la clave a mano, primer código y los códigos de recuperación una sola vez', async () => {
    vi.mocked(twoFactorService.status).mockResolvedValue({ available: true, enabled: false, pending: false, recoveryCodesLeft: 0 })
    vi.mocked(twoFactorService.setup).mockResolvedValue({ secret: 'JBSW Y3DP EHPK 3PXP', otpauthUri: 'otpauth://totp/Cash-Out:ana?secret=JBSWY3DPEHPK3PXP&issuer=Cash-Out' })
    vi.mocked(twoFactorService.enable).mockResolvedValue(CODES)
    withAuth(<TwoFactorSection />)

    await userEvent.click(await screen.findByRole('button', { name: 'Activar' }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText('Tu contraseña'), 'Secreto123!')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continuar' }))

    expect(twoFactorService.setup).toHaveBeenCalledWith({ password: 'Secreto123!', code: undefined })
    expect(await screen.findByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument()
    expect(screen.getByTitle('Código QR para tu app autenticadora')).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Código de 6 dígitos'), '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Activar' }))

    expect(twoFactorService.enable).toHaveBeenCalledWith('123456')
    const list = await screen.findByRole('list', { name: 'Códigos de recuperación' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(10)
    await userEvent.click(screen.getByRole('button', { name: 'Ya los guardé' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('un código equivocado al activar lo dice y deja volver a intentar', async () => {
    vi.mocked(twoFactorService.status).mockResolvedValue({ available: true, enabled: false, pending: false, recoveryCodesLeft: 0 })
    vi.mocked(twoFactorService.setup).mockResolvedValue({ secret: 'JBSW Y3DP', otpauthUri: 'otpauth://totp/x?secret=JBSWY3DP' })
    vi.mocked(twoFactorService.enable).mockRejectedValue(new ApiError({ kind: 'http', status: 401, serverMessage: 'El código no es correcto. Revisa que la hora del celular esté al día.' }))
    withAuth(<TwoFactorSection />)

    await userEvent.click(await screen.findByRole('button', { name: 'Activar' }))
    await userEvent.type(await screen.findByLabelText('Tu contraseña'), 'Secreto123!')
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    await userEvent.type(await screen.findByLabelText('Código de 6 dígitos'), '000000')
    await userEvent.click(screen.getByRole('button', { name: 'Activar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('la hora del celular')
  })

  it('desactivar pide la contraseña y el código', async () => {
    vi.mocked(twoFactorService.status).mockResolvedValue({ available: true, enabled: true, pending: false, recoveryCodesLeft: 8 })
    vi.mocked(twoFactorService.disable).mockResolvedValue()
    const auth = withAuth(<TwoFactorSection />, { user: { ...ana, twoFactorEnabled: true } })

    expect(await screen.findByText('Te quedan 8 códigos de recuperación.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Desactivar' }))
    const dialog = await screen.findByRole('dialog')
    const submit = within(dialog).getByRole('button', { name: 'Desactivar' })
    await userEvent.type(within(dialog).getByLabelText('Tu contraseña'), 'Secreto123!')
    expect(submit).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText(/Código de tu app/), '654321')
    await userEvent.click(submit)

    await waitFor(() => expect(twoFactorService.disable).toHaveBeenCalledWith({ password: 'Secreto123!', code: '654321' }))
    expect(auth.updateUser).toHaveBeenCalledWith(expect.objectContaining({ twoFactorEnabled: false }))
  })
})

describe('Verificación en dos pasos: al entrar', () => {
  it('pide el código, lo manda y un error lo muestra sin perder el desafío', async () => {
    const completeTwoFactor = vi.fn()
      .mockRejectedValueOnce(new ApiError({ kind: 'http', status: 401, serverMessage: 'El código no es correcto o ya se usó.' }))
      .mockResolvedValueOnce(ana)
    const auth = withAuth(<TwoFactorStep />, { user: null, status: 'anonymous', twoFactorChallenge: 'desafio', completeTwoFactor })

    await userEvent.type(screen.getByLabelText('Código'), '111111')
    await userEvent.click(screen.getByRole('button', { name: 'Verificar y entrar' }))
    expect(await screen.findByText('El código no es correcto o ya se usó.')).toBeInTheDocument()
    // Volver al primer paso sigue a mano.
    await userEvent.click(screen.getByRole('button', { name: 'Volver a iniciar sesión' }))
    expect(auth.cancelTwoFactor).toHaveBeenCalled()

    // Un codigo de recuperacion tambien vale, escrito como sea.
    await userEvent.type(screen.getByLabelText('Código'), 'aaaaa-bbbbb')
    await userEvent.click(screen.getByRole('button', { name: 'Verificar y entrar' }))
    await waitFor(() => expect(completeTwoFactor).toHaveBeenLastCalledWith('aaaaa-bbbbb'))
  })
})
