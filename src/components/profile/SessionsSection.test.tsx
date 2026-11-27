import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { lastActive } from '@/lib/sessions'
import { sessionService } from '@/services/sessionService'
import type { SessionInfo } from '@/types/sessions'
import { SessionsSection } from './SessionsSection'

vi.mock('@/services/sessionService', () => ({ sessionService: { list: vi.fn(), close: vi.fn(), closeOthers: vi.fn(), connections: vi.fn(), closeConnection: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const now = Date.parse('2026-11-27T20:00:00Z')
const mine: SessionInfo = { id: 's1', device: 'Chrome en Windows', location: 'Miraflores, Lima', ip: '190.235.•.•', startedAt: '2026-11-20T10:00:00-05:00', lastUsedAt: new Date().toISOString(), current: true }
const stranger: SessionInfo = { id: 's2', device: 'App Cash-Out en Android (Pixel 7)', location: 'San Juan de Lurigancho, Lima', ip: '181.65.•.•', startedAt: '2026-11-27T09:00:00-05:00', lastUsedAt: new Date(Date.now() - 5 * 60_000).toISOString(), current: false }

describe('Sesiones activas: reglas', () => {
  it('dice hace cuanto se uso', () => {
    expect(lastActive('2026-11-27T19:59:40Z', now)).toBe('ahora')
    expect(lastActive('2026-11-27T19:55:00Z', now)).toBe('hace 5 min')
    expect(lastActive('2026-11-27T17:00:00Z', now)).toBe('hace 3 h')
    expect(lastActive('2026-11-26T15:00:00-05:00', now)).toBe('hace 1 día')
  })
})

describe('SessionsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(sessionService.connections).mockResolvedValue([])
  })

  it('muestra dispositivo, distrito e IP tapada, marca la actual y cierra la ajena', async () => {
    vi.mocked(sessionService.list).mockResolvedValueOnce([mine, stranger]).mockResolvedValue([mine])
    vi.mocked(sessionService.close).mockResolvedValue()
    render(<SessionsSection />)

    const list = await screen.findByRole('list', { name: 'Sesiones activas' })
    const rows = within(list).getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('Este dispositivo')).toBeInTheDocument()
    expect(within(rows[1]).getByText('San Juan de Lurigancho, Lima')).toBeInTheDocument()
    expect(within(rows[1]).getByText(/IP 181\.65\.•\.• · Activa hace 5 min/)).toBeInTheDocument()
    // La actual no se cierra desde aqui: para eso esta "Cerrar sesion".
    expect(within(rows[0]).queryByRole('button')).not.toBeInTheDocument()

    await userEvent.click(within(rows[1]).getByRole('button', { name: 'Cerrar la sesión de App Cash-Out en Android (Pixel 7)' }))
    await waitFor(() => expect(sessionService.close).toHaveBeenCalledWith('s2'))
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1))
  })

  it('cerrar todas las demás pide confirmación', async () => {
    vi.mocked(sessionService.list).mockResolvedValue([mine, stranger])
    vi.mocked(sessionService.connections).mockResolvedValue([{ kind: 'WHATSAPP', label: 'WhatsApp', detail: '+51 9•• ••• 777', since: null, lastUsedAt: null }])
    vi.mocked(sessionService.closeOthers).mockResolvedValue({ closed: 1, connections: 1 })
    render(<SessionsSection />)

    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar todas las demás' }))
    const dialog = await screen.findByRole('alertdialog', { name: '¿Cerrar todas las demás sesiones?' })
    // Avisa que tambien se corta WhatsApp: no usa sesion y podria haberlo vinculado otro.
    expect(within(dialog).getByText(/También se desconectan tu WhatsApp/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cerrar todas' }))
    await waitFor(() => expect(sessionService.closeOthers).toHaveBeenCalled())
  })
})

describe('SessionsSection: conexiones', () => {
  it('lista WhatsApp, el atajo y Gmail, y quita uno', async () => {
    vi.mocked(sessionService.list).mockResolvedValue([mine])
    vi.mocked(sessionService.connections).mockResolvedValueOnce([
      { kind: 'WHATSAPP', label: 'WhatsApp', detail: '+51 9•• ••• 777', since: null, lastUsedAt: new Date(Date.now() - 2 * 3600_000).toISOString() },
      { kind: 'SHORTCUT', label: 'Atajo de iPhone', detail: 'Anota tus pagos con Apple Pay', since: null, lastUsedAt: null },
    ]).mockResolvedValue([])
    vi.mocked(sessionService.closeConnection).mockResolvedValue()
    render(<SessionsSection />)

    const list = await screen.findByRole('list', { name: 'Conexiones' })
    expect(within(list).getByText('+51 9•• ••• 777')).toBeInTheDocument()
    expect(within(list).getByText('Usado hace 2 h')).toBeInTheDocument()
    expect(within(list).getByText('Sin uso todavía')).toBeInTheDocument()
    await userEvent.click(within(list).getByRole('button', { name: 'Quitar WhatsApp' }))
    await waitFor(() => expect(sessionService.closeConnection).toHaveBeenCalledWith('WHATSAPP'))
  })
})

