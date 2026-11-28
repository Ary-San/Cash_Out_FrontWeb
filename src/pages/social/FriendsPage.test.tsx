import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { friendService } from '@/services/friendService'
import type { SocialCard } from '@/types/social'
import FriendCardPage from './FriendCardPage'
import FriendsPage from './FriendsPage'

vi.mock('@/services/friendService', () => ({
  friendService: {
    me: vi.fn(), setVisible: vi.fn(), list: vi.fn(), ranking: vi.fn(), request: vi.fn(), accept: vi.fn(), reject: vi.fn(),
    card: vi.fn(), remove: vi.fn(), block: vi.fn(),
  },
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const card: SocialCard = {
  userId: 1, name: 'Ana Torres', hidden: false, monthEarned: 40, totalEarned: 120,
  sources: { MOVEMENTS: 70, GOALS: 0, GAMES: 30, PODIUMS: 20, RACES: 0 },
  streak: 4, bestStreak: 9, badges: [{ key: 'STREAK_7', title: 'Una semana seguida', description: 'Anotó algo 7 días seguidos.', earnedAt: '2026-11-20T10:00:00' }],
  games: [{ title: 'Quiz de ahorro', bestScore: 8, plays: 3 }], raceWins: 1, podiums: 2,
}
const empty = { friends: [], incoming: [], outgoing: [] }

describe('FriendsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(friendService.me).mockResolvedValue({ code: 'K7M2Q9XA', visible: true, card })
    vi.mocked(friendService.ranking).mockResolvedValue({
      weekStart: '2026-11-23',
      rows: [
        { position: 1, userId: 2, name: 'Beto Ruiz', tokens: 50, me: false },
        { position: 2, userId: 1, name: 'Ana Torres', tokens: 15, me: true },
      ],
    })
  })

  it('muestra el código, el ranking y la tarjeta propia; agrega por código y acepta solicitudes', async () => {
    vi.mocked(friendService.list).mockResolvedValue({ ...empty, incoming: [{ id: 9, userId: 3, name: 'Carla', createdAt: '2026-11-28T09:00:00' }] })
    vi.mocked(friendService.request).mockResolvedValue(empty)
    vi.mocked(friendService.accept).mockResolvedValue(empty)
    render(<MemoryRouter initialEntries={['/amigos?codigo=ABCD2345']}><FriendsPage /></MemoryRouter>)

    expect(await screen.findByText('K7M2Q9XA')).toBeInTheDocument()
    expect(screen.getByTitle('Código QR para agregarte como amigo')).toBeInTheDocument()
    const ranking = await screen.findByRole('list', { name: 'Ranking de la semana' })
    expect(within(ranking).getByText('Ana Torres (tú)')).toBeInTheDocument()
    expect(screen.getByText('Así te ven tus amigos')).toBeInTheDocument()

    // El enlace con ?codigo= deja el código listo.
    expect(screen.getByLabelText('Código de tu amigo')).toHaveValue('ABCD2345')
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(friendService.request).toHaveBeenCalledWith('ABCD2345'))

    const incoming = screen.getByRole('region', { name: 'Solicitudes recibidas' })
    await userEvent.click(within(incoming).getByRole('button', { name: 'Aceptar' }))
    await waitFor(() => expect(friendService.accept).toHaveBeenCalledWith(9))
  })

  it('bloquear a un amigo pide confirmación', async () => {
    vi.mocked(friendService.list).mockResolvedValue({ ...empty, friends: [{ userId: 2, name: 'Beto Ruiz', since: '2026-11-20T10:00:00' }] })
    vi.mocked(friendService.block).mockResolvedValue(empty)
    render(<MemoryRouter><FriendsPage /></MemoryRouter>)

    await userEvent.click(await screen.findByRole('button', { name: 'Bloquear a Beto Ruiz' }))
    const dialog = await screen.findByRole('alertdialog', { name: '¿Bloquear a Beto Ruiz?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Bloquear' }))
    await waitFor(() => expect(friendService.block).toHaveBeenCalledWith(2))
  })
})

describe('FriendCardPage', () => {
  beforeEach(() => vi.clearAllMocks())

  const renderAt = () =>
    render(
      <MemoryRouter initialEntries={['/amigos/1']}>
        <Routes>
          <Route path="/amigos/:id" element={<FriendCardPage />} />
        </Routes>
      </MemoryRouter>,
    )

  it('muestra las fichas por origen, la racha, las insignias y los juegos', async () => {
    vi.mocked(friendService.card).mockResolvedValue(card)
    renderAt()
    expect(await screen.findByRole('heading', { name: /Ana Torres/ })).toBeInTheDocument()
    expect(screen.getByLabelText(/Minijuegos: 30/)).toBeInTheDocument()
    expect(screen.getByText('4 días')).toBeInTheDocument()
    expect(screen.getByText('Una semana seguida')).toBeInTheDocument()
    expect(screen.getByText(/1 carrera ganada · 2 podios/)).toBeInTheDocument()
  })

  it('si la escondió, solo dice eso', async () => {
    vi.mocked(friendService.card).mockResolvedValue({ ...card, hidden: true, totalEarned: null, sources: null, badges: [], games: [] })
    renderAt()
    expect(await screen.findByText('Ana Torres prefirió no mostrar su tarjeta.')).toBeInTheDocument()
  })
})
