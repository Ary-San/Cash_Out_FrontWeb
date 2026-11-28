import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { ApiError } from '@/api/errors'
import { AuthContext, type AuthContextValue } from '@/contexts/authContext'
import { detectedService } from '@/services/detectedService'
import { userService } from '@/services/userService'
import { whatsappService } from '@/services/whatsappService'
import type { User } from '@/types/auth'
import ProfilePage from './ProfilePage'
import ProfileSectionPage from './ProfileSectionPage'
import { PROFILE_SECTIONS } from './sections'

vi.mock('@/services/userService', () => ({
  userService: {
    updateMe: vi.fn(),
    changePassword: vi.fn(),
    deleteMe: vi.fn(),
    uploadAvatar: vi.fn(),
    removeAvatar: vi.fn(),
    getAvatar: vi.fn(async () => new Blob(['foto'], { type: 'image/jpeg' })),
  },
}))
vi.mock('@/services/detectedService', () => ({
  detectedService: {
    gmailStatus: vi.fn(),
    tokenStatus: vi.fn(),
    confirmGmail: vi.fn(),
    gmailConnectUrl: vi.fn(),
    scanGmailMonth: vi.fn(),
    disconnectGmail: vi.fn(),
    newToken: vi.fn(),
    revokeToken: vi.fn(),
  },
}))
vi.mock('@/services/whatsappService', () => ({
  whatsappService: { status: vi.fn(), link: vi.fn(), unlink: vi.fn() },
}))
// jsdom no decodifica imagenes: el recorte se reemplaza por una imagen ya lista.
vi.mock('@/lib/avatar', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/avatar')>()),
  resizeAvatar: vi.fn(async () => new Blob(['recortada'], { type: 'image/jpeg' })),
}))

const valeria: User = {
  id: 5,
  name: 'Valeria Quispe',
  email: 'valeria@checkout.test',
  roles: ['USER'],
  status: 'ACTIVE',
  birthDate: '2004-05-12',
  createdAt: '2026-10-03T18:47:00',
  googleOnly: false,
  googleLinked: false,
  emailVerified: true,
}

function renderPage(user: User = valeria, path = '/perfil') {
  const auth: AuthContextValue = {
    status: 'authenticated',
    user,
    endReason: null,
    login: vi.fn(async () => user),
    register: vi.fn(),
    loginWithGoogle: vi.fn(),
    verifyEmail: vi.fn(),
    twoFactorChallenge: null,
    completeTwoFactor: vi.fn(),
    cancelTwoFactor: vi.fn(),
    logout: vi.fn(async () => {}),
    updateUser: vi.fn(),
    retryRestore: vi.fn(),
    hasRole: (role) => user.roles.includes(role),
  }
  const router = createMemoryRouter(
    [
      {
        path: '/perfil',
        children: [
          { index: true, element: <ProfilePage /> },
          ...PROFILE_SECTIONS.map((section) => ({ path: section.slug, element: <ProfileSectionPage /> })),
        ],
      },
    ],
    { initialEntries: [path] },
  )
  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  )
  return { auth, router }
}

const NEW_PASSWORD = 'Otra-Clave-2026'

async function fillPassword(current: string) {
  await userEvent.type(screen.getByLabelText('Contraseña actual'), current)
  await userEvent.type(screen.getByLabelText('Contraseña nueva'), NEW_PASSWORD)
  await userEvent.type(screen.getByLabelText('Repite la contraseña nueva'), NEW_PASSWORD)
  await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
}

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.mocked(userService.updateMe).mockReset()
    vi.mocked(userService.changePassword).mockReset()
    vi.mocked(userService.deleteMe).mockReset()
    vi.mocked(userService.uploadAvatar).mockReset()
    vi.mocked(userService.removeAvatar).mockReset()
    vi.mocked(detectedService.gmailStatus).mockResolvedValue({
      available: true,
      connected: true,
      email: 'valeria@gmail.com',
      status: 'ACTIVE',
      lastCheckedAt: '2026-11-28T09:30:00',
    })
    vi.mocked(detectedService.tokenStatus).mockResolvedValue({ active: false, createdAt: null, lastUsedAt: null })
    vi.mocked(whatsappService.status).mockResolvedValue({
      linked: true,
      phone: '+51 9•• ••• 777',
      code: null,
      codeExpiresAt: null,
      number: '+14155238886',
      joinText: null,
    })
    URL.createObjectURL = vi.fn(() => 'blob:vista-previa')
    URL.revokeObjectURL = vi.fn()
  })

  it('guarda el nombre y actualiza la sesion; el correo no se edita', async () => {
    vi.mocked(userService.updateMe).mockResolvedValue({ ...valeria, name: 'Valeria Q.' })
    const { auth } = renderPage(valeria, '/perfil/datos')

    expect(screen.getByLabelText('Correo')).toHaveAttribute('readonly')
    expect(screen.getByRole('button', { name: 'Guardar perfil' })).toBeDisabled()
    expect(screen.getByText('Todo está guardado')).toBeInTheDocument()

    const name = screen.getByLabelText('Nombre')
    await userEvent.clear(name)
    await userEvent.type(name, 'Valeria Q.')
    expect(screen.getByText('Cambiado')).toBeInTheDocument()
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Guardar perfil' }))

    await waitFor(() => expect(userService.updateMe).toHaveBeenCalledWith({ name: 'Valeria Q.', birthDate: '2004-05-12' }))
    expect(auth.updateUser).toHaveBeenCalledWith({ ...valeria, name: 'Valeria Q.' })
    expect(userService.uploadAvatar).not.toHaveBeenCalled()
  })

  it('la foto nueva se ve antes de guardar y se sube recien al guardar', async () => {
    const withPhoto = { ...valeria, avatarUpdatedAt: '2026-10-19T08:50:00' }
    vi.mocked(userService.uploadAvatar).mockResolvedValue(withPhoto)
    const { auth } = renderPage(valeria, '/perfil/datos')

    await userEvent.upload(screen.getByLabelText('Elegir foto de perfil'), new File(['foto'], 'yo.png', { type: 'image/png' }))
    expect(await screen.findByText('Cambiado')).toBeInTheDocument()
    expect(userService.uploadAvatar).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: 'Guardar perfil' }))

    await waitFor(() => expect(userService.uploadAvatar).toHaveBeenCalledWith(expect.any(Blob)))
    expect(userService.updateMe).not.toHaveBeenCalled()
    expect(auth.updateUser).toHaveBeenCalledWith(withPhoto)
  })

  it('una foto de mas de 2 MB se rechaza sin subirla', async () => {
    renderPage(valeria, '/perfil/datos')

    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'grande.png', { type: 'image/png' })
    await userEvent.upload(screen.getByLabelText('Elegir foto de perfil'), big)

    expect(await screen.findByText('La foto pesa más de 2 MB.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar perfil' })).toBeDisabled()
  })

  it('quitar la foto guardada la borra al guardar; descartar deja todo como estaba', async () => {
    vi.mocked(userService.removeAvatar).mockResolvedValue(valeria)
    renderPage({ ...valeria, avatarUpdatedAt: '2026-10-19T08:50:00' }, '/perfil/datos')

    await userEvent.click(screen.getByRole('button', { name: 'Quitar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(screen.getByText('Todo está guardado')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Quitar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar perfil' }))

    await waitFor(() => expect(userService.removeAvatar).toHaveBeenCalledTimes(1))
  })

  it('una fecha de nacimiento guardada no se puede dejar vacia', async () => {
    renderPage(valeria, '/perfil/datos')

    await userEvent.clear(screen.getByLabelText(/Fecha de nacimiento/))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar perfil' }))

    expect(await screen.findByText('Puedes cambiar la fecha, pero no dejarla vacía.')).toBeInTheDocument()
    expect(userService.updateMe).not.toHaveBeenCalled()
  })

  it('con la contrasena actual equivocada lo marca en el campo y no cierra la sesion', async () => {
    vi.mocked(userService.changePassword).mockRejectedValue(new ApiError({ kind: 'http', status: 401 }))
    const { auth } = renderPage(valeria, '/perfil/contrasena')

    await fillPassword('NoEsEsta1!')

    expect(await screen.findByText('La contraseña actual no es correcta.')).toBeInTheDocument()
    expect(screen.getByLabelText('Contraseña actual')).toHaveFocus()
    expect(auth.login).not.toHaveBeenCalled()
    expect(auth.logout).not.toHaveBeenCalled()
  })

  it('tras cambiar la contrasena vuelve a entrar con la nueva, porque el backend cierra todas las sesiones', async () => {
    vi.mocked(userService.changePassword).mockResolvedValue()
    const { auth } = renderPage(valeria, '/perfil/contrasena')

    await fillPassword('Actual-2026!')

    await waitFor(() =>
      expect(userService.changePassword).toHaveBeenCalledWith({ currentPassword: 'Actual-2026!', newPassword: NEW_PASSWORD }),
    )
    await waitFor(() => expect(auth.login).toHaveBeenCalledWith({ email: valeria.email, password: NEW_PASSWORD }))
    expect(screen.getByLabelText('Contraseña nueva')).toHaveValue('')
    expect(auth.logout).not.toHaveBeenCalled()
  })

  it('la contrasena nueva tiene que coincidir y ser distinta de la actual', async () => {
    renderPage(valeria, '/perfil/contrasena')

    await userEvent.type(screen.getByLabelText('Contraseña actual'), NEW_PASSWORD)
    await userEvent.type(screen.getByLabelText('Contraseña nueva'), NEW_PASSWORD)
    await userEvent.type(screen.getByLabelText('Repite la contraseña nueva'), 'Otra-Cosa-2026')
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))

    expect(await screen.findByText('Las contraseñas no coinciden.')).toBeInTheDocument()
    expect(screen.getByText('La contraseña nueva tiene que ser distinta de la actual.')).toBeInTheDocument()
    expect(userService.changePassword).not.toHaveBeenCalled()
  })

  it('eliminar la cuenta pide escribir ELIMINAR y la contrasena, y despues cierra la sesion', async () => {
    vi.mocked(userService.deleteMe).mockResolvedValue()
    const { auth } = renderPage(valeria, '/perfil/eliminar-cuenta')

    await userEvent.click(screen.getByRole('button', { name: 'Eliminar mi cuenta' }))
    const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar tu cuenta?' })
    const confirm = within(dialog).getByRole('button', { name: 'Eliminar todo' })
    expect(confirm).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText(/para confirmar/), 'eliminar')
    // Escribir la palabra no alcanza: un token de acceso no puede destruir la cuenta.
    expect(confirm).toBeDisabled()
    await userEvent.type(within(dialog).getByLabelText('Tu contraseña'), 'Secreto123!')
    expect(confirm).toBeEnabled()
    expect(userService.deleteMe).not.toHaveBeenCalled()
    await userEvent.click(confirm)

    await waitFor(() => expect(userService.deleteMe).toHaveBeenCalledWith({ password: 'Secreto123!' }))
    await waitFor(() => expect(auth.logout).toHaveBeenCalledTimes(1))
  })

  it('una cuenta con Google confirma la baja con Google, no con una contrasena', async () => {
    renderPage({ ...valeria, googleOnly: true, googleLinked: true }, '/perfil/eliminar-cuenta')

    await userEvent.click(screen.getByRole('button', { name: 'Eliminar mi cuenta' }))
    const dialog = await screen.findByRole('alertdialog', { name: '¿Eliminar tu cuenta?' })

    expect(within(dialog).queryByLabelText('Tu contraseña')).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Eliminar todo' })).not.toBeInTheDocument()
    expect(within(dialog).getByText(/Confirma con la cuenta de Google/)).toBeInTheDocument()
  })

  it('una cuenta creada con Google no ofrece cambiar la contraseña', () => {
    renderPage({ ...valeria, googleOnly: true, googleLinked: true }, '/perfil/contrasena')

    const security = screen.getByRole('region', { name: 'Contraseña' })
    expect(security).toHaveTextContent('Entras con la cuenta de Google valeria@checkout.test')
    expect(screen.queryByLabelText(/Contraseña actual/)).not.toBeInTheDocument()
  })

  it('muestra un boton por apartado, con su estado, y cada uno abre su pagina', async () => {
    renderPage()

    for (const group of ['Cuenta', 'Seguridad', 'Registro automático', 'Zona de riesgo']) {
      expect(screen.getByRole('region', { name: group })).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: /Sesiones activas/ })).toHaveAttribute('href', '/perfil/sesiones')
    expect(screen.getByRole('link', { name: /Verificación en dos pasos/ })).toHaveTextContent('Inactiva')
    expect(await screen.findByText('Conectado')).toBeInTheDocument()
    expect(await screen.findByText('Anotas escribiendo desde +51 9•• ••• 777')).toBeInTheDocument()
    expect(await screen.findByText('Sin configurar')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: /Datos personales/ }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Datos personales' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre')).toHaveValue('Valeria Quispe')
    expect(screen.getByRole('link', { name: 'Volver a mi perfil' })).toHaveAttribute('href', '/perfil')
  })

  it('los enlaces viejos con ancla y la vuelta de Google llegan a su apartado', async () => {
    const { router } = renderPage(valeria, '/perfil#perfil-baja')
    await waitFor(() => expect(router.state.location.pathname).toBe('/perfil/eliminar-cuenta'))
    expect(screen.getByRole('heading', { level: 1, name: 'Eliminar cuenta' })).toBeInTheDocument()

    await router.navigate('/perfil?gmail=cancelado')
    // El apartado de correos lee ?gmail=... y lo limpia de la direccion.
    await waitFor(() => expect(router.state.location.pathname).toBe('/perfil/correos'))
  })

  it('sin el rol de estudiante no hay registro automatico, ni entrando por la direccion', async () => {
    const admin: User = { ...valeria, roles: ['ADMIN'] }
    const { router } = renderPage(admin)
    expect(screen.queryByRole('region', { name: 'Registro automático' })).not.toBeInTheDocument()
    expect(detectedService.gmailStatus).not.toHaveBeenCalled()

    await router.navigate('/perfil/correos')
    await waitFor(() => expect(router.state.location.pathname).toBe('/perfil'))
  })
})
