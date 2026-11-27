import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { useLiveRoom } from '@/hooks/useLiveRoom'
import { updownService } from '@/services/updownService'
import type { UpDownPlayer, UpDownView } from '@/types/updown'
import UpDownPlayerPage from './UpDownPlayerPage'

vi.mock('@/hooks/useLiveRoom', () => ({ useLiveRoom: vi.fn() }))
vi.mock('@/services/updownService', () => ({
  updownService: { join: vi.fn(), vote: vi.fn(), reveal: vi.fn(), next: vi.fn(), playSolo: vi.fn() },
}))

const room = vi.mocked(useLiveRoom)
const vote = vi.mocked(updownService.vote)
const apply = vi.fn()

const me: UpDownPlayer = {
  id: 1, rank: 1, name: 'Valeria', points: 1000, hits: 0, voted: false, choice: null, bet: 0, delta: 0, me: true, prize: 0,
}
const voting: UpDownView = {
  code: 'KX7Q2M',
  phase: 'VOTING',
  host: false,
  joined: true,
  maxPlayers: 40,
  startPoints: 1000,
  minBet: 10,
  round: 1,
  totalRounds: 8,
  secondsLeft: 12,
  votingSeconds: 20,
  question: {
    sector: 'Bancos regionales',
    period: 'marzo de 2023',
    context: 'Silicon Valley Bank anuncia una gran pérdida en bonos.',
    past: Array.from({ length: 80 }, (_, i) => 120 - i / 4),
    future: null,
    reveal: null,
  },
  tally: { answered: 0, options: [] },
  ranking: [me],
  me,
  history: [],
}

function renderPage(view: UpDownView) {
  room.mockReturnValue({ view, connection: 'live', apply })
  const router = createMemoryRouter([{ path: '/minijuegos/sube-o-baja/:code', element: <UpDownPlayerPage /> }], {
    initialEntries: ['/minijuegos/sube-o-baja/KX7Q2M'],
  })
  render(<RouterProvider router={router} />)
}

describe('UpDownPlayerPage', () => {
  it('elige, apuesta con un atajo y confirma', async () => {
    vote.mockResolvedValue(voting)
    renderPage(voting)

    expect(screen.getByText(/Silicon Valley Bank/)).toBeInTheDocument()
    const confirm = screen.getByRole('button', { name: 'Elige una opción' })
    expect(confirm).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: /Baja/ }))
    await userEvent.click(screen.getByRole('button', { name: '50 %' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar apuesta' }))

    expect(vote).toHaveBeenCalledWith('KX7Q2M', 'DOWN', 500)
    expect(apply).toHaveBeenCalledWith(voting)
  })

  it('al revelar muestra lo que gano y la leccion', () => {
    const won = { ...me, voted: true, choice: 'DOWN' as const, bet: 300, delta: 300, points: 1300 }
    renderPage({
      ...voting,
      phase: 'REVEAL',
      question: {
        ...voting.question!,
        future: Array.from({ length: 22 }, (_, i) => 100 - i),
        reveal: {
          name: 'un índice de bancos regionales de EE. UU. (KRE)',
          date: '2023-03-09',
          outcome: 'DOWN',
          changePercent: -18.4,
          lesson: 'El miedo se contagió a otros bancos.',
        },
      },
      ranking: [won],
      me: won,
    })

    expect(screen.getByText('¡Acertaste!')).toBeInTheDocument()
    expect(screen.getByText('+300 pts')).toBeInTheDocument()
    expect(screen.getByText(/El miedo se contagió/)).toBeInTheDocument()
    expect(screen.getByText('La siguiente ronda la abre el anfitrión.')).toBeInTheDocument()
  })

  it('jugando solo, el jugador revela sin esperar y abre la siguiente pregunta', async () => {
    const voted = { ...me, voted: true, choice: 'UP' as const, bet: 100 }
    const solo: UpDownView = { ...voting, host: true, ranking: [voted], me: voted }
    vi.mocked(updownService.reveal).mockResolvedValue(solo)
    renderPage(solo)

    expect(screen.queryByText(/Esperando a los demás/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Revelar ahora' }))
    expect(updownService.reveal).toHaveBeenCalledWith('KX7Q2M')
  })

  it('jugando solo, al revelar el boton abre la siguiente pregunta', async () => {
    const voted = { ...me, voted: true, choice: 'UP' as const, bet: 100, delta: -100, points: 900 }
    const revealed: UpDownView = {
      ...voting,
      host: true,
      phase: 'REVEAL',
      question: {
        ...voting.question!,
        future: [100, 90],
        reveal: { name: 'KRE', date: '2023-03-09', outcome: 'DOWN', changePercent: -18.4, lesson: 'El miedo se contagió.' },
      },
      ranking: [voted],
      me: voted,
    }
    vi.mocked(updownService.next).mockResolvedValue(revealed)
    renderPage(revealed)

    await userEvent.click(screen.getByRole('button', { name: 'Siguiente pregunta' }))
    expect(updownService.next).toHaveBeenCalledWith('KX7Q2M')
  })

  it('al terminar muestra las fichas del podio, y quien jugo solo sabe por que no gano', () => {
    const winner = { ...me, points: 1400, hits: 6, prize: 30 }
    renderPage({ ...voting, phase: 'FINISHED', question: null, ranking: [winner, { ...me, id: 2, rank: 2, name: 'Ana', me: false, prize: 20 }], me: winner })
    expect(screen.getByText('+30.00 fichas')).toBeInTheDocument()
  })

  it('jugando solo no hay podio que pagar', () => {
    renderPage({ ...voting, phase: 'FINISHED', question: null, ranking: [me], me })
    expect(screen.getByText('Jugaste solo: el podio gana fichas desde 2 jugadores')).toBeInTheDocument()
  })
})
