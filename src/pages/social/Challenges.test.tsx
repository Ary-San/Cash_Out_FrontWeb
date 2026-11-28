import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { challengeService } from '@/services/challengeService'
import { friendService } from '@/services/friendService'
import { splitService } from '@/services/splitService'
import type { UpDownChallenge } from '@/types/social'
import SplitBillsPage from '@/pages/splits/SplitBillsPage'
import ChallengePlayPage from './ChallengePlayPage'
import SavingsChallengesPage from './SavingsChallengesPage'

vi.mock('@/services/challengeService', () => ({
  challengeService: { list: vi.fn(), get: vi.fn(), create: vi.fn(), answer: vi.fn(), decline: vi.fn(), savings: vi.fn(), createSavings: vi.fn(), respondSavings: vi.fn() },
}))
vi.mock('@/services/friendService', () => ({ friendService: { list: vi.fn(() => Promise.resolve({ friends: [], incoming: [], outgoing: [] })) } }))
vi.mock('@/services/splitService', () => ({
  splitService: { list: vi.fn(), balances: vi.fn(), owed: vi.fn(), nudge: vi.fn(), setPaid: vi.fn(), setSettled: vi.fn(), remove: vi.fn(), create: vi.fn(), hint: vi.fn() },
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const cases = [1, 2, 3, 4, 5].map((id) => ({ id, name: `Caso ${id}`, sector: 'Tecnología', date: '2025-03-10', context: 'Contexto', outcome: null, changePercent: null, lesson: null }))
const pending: UpDownChallenge = {
  id: 7, opponentName: 'Beto Ruiz', sentByMe: false, status: 'PENDING', myTurn: true, myScore: null, theirScore: null, result: null,
  expiresAt: '2026-12-05T10:00:00', cases, myAnswers: null, theirAnswers: null,
}

describe('Desafío de ¿Sube o baja?', () => {
  beforeEach(() => vi.clearAllMocks())

  it('hay que responder los 5 casos y luego se ven los resultados', async () => {
    vi.mocked(challengeService.get).mockResolvedValue(pending)
    vi.mocked(challengeService.answer).mockResolvedValue({
      ...pending, status: 'DONE', myTurn: false, myScore: 4, theirScore: 2, result: 'WON',
      cases: cases.map((c) => ({ ...c, outcome: 'UP', changePercent: 12.5, lesson: 'La lección' })),
      myAnswers: ['UP', 'UP', 'UP', 'UP', 'DOWN'], theirAnswers: ['DOWN', 'DOWN', 'UP', 'UP', 'DOWN'],
    })
    render(
      <MemoryRouter initialEntries={['/amigos/desafios/7']}>
        <Routes>
          <Route path="/amigos/desafios/:id" element={<ChallengePlayPage />} />
        </Routes>
      </MemoryRouter>,
    )

    const send = await screen.findByRole('button', { name: 'Enviar mis respuestas' })
    expect(send).toBeDisabled()
    for (let i = 1; i <= 5; i++) {
      await userEvent.click(within(screen.getByRole('radiogroup', { name: `Tu respuesta para el caso ${i}` })).getByRole('radio', { name: i === 5 ? 'Baja' : 'Sube' }))
    }
    await userEvent.click(send)
    await waitFor(() => expect(challengeService.answer).toHaveBeenCalledWith(7, ['UP', 'UP', 'UP', 'UP', 'DOWN']))
    expect(await screen.findByText('Ganaste 4 a 2')).toBeInTheDocument()
    expect(screen.getAllByText('La lección')).toHaveLength(5)
  })
})

describe('Retos de ahorro', () => {
  beforeEach(() => vi.clearAllMocks())

  it('muestra mi monto, de los demás solo el %, y deja unirse a una invitación', async () => {
    vi.mocked(challengeService.savings).mockResolvedValue([
      {
        id: 3, title: 'S/ 200 en diciembre', target: 200, startsOn: '2026-12-01', endsOn: '2026-12-31', finished: false, daysLeft: 20, myStatus: 'INVITED',
        members: [
          { userId: 1, name: 'Ana', me: false, status: 'ACCEPTED', saved: null, percent: 60, completed: false },
          { userId: 2, name: 'Yo', me: true, status: 'INVITED', saved: 0, percent: 0, completed: false },
        ],
      },
    ])
    vi.mocked(challengeService.respondSavings).mockResolvedValue({} as never)
    render(<MemoryRouter><SavingsChallengesPage /></MemoryRouter>)

    const progress = await screen.findByRole('list', { name: 'Avance en S/ 200 en diciembre' })
    expect(within(progress).getByText('60 %')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Unirme' }))
    await waitFor(() => expect(challengeService.respondSavings).toHaveBeenCalledWith(3, true))
  })
})

describe('Cuentas de amigos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lo que le debo a un amigo se puede avisar una vez al día', async () => {
    vi.mocked(splitService.list).mockResolvedValue([])
    vi.mocked(splitService.balances).mockResolvedValue([])
    vi.mocked(splitService.owed).mockResolvedValue([
      { partId: 9, billId: 2, title: 'Cena', date: '2026-11-27', ownerName: 'Ana Torres', amount: 30, kind: 'I_OWE', settled: false, canNudge: true },
      { partId: 10, billId: 3, title: 'Taxi', date: '2026-11-26', ownerName: 'Luis', amount: 20, kind: 'OWES_ME', settled: false, canNudge: false },
    ])
    vi.mocked(splitService.nudge).mockResolvedValue({} as never)
    render(<MemoryRouter><SplitBillsPage /></MemoryRouter>)

    const list = await screen.findByRole('list', { name: 'En cuentas de tus amigos' })
    expect(within(list).getByText(/Le debes S\/\s?30\.00 a Ana Torres/)).toBeInTheDocument()
    expect(within(list).getByRole('button', { name: 'Recordado hoy' })).toBeDisabled()
    await userEvent.click(within(list).getByRole('button', { name: 'Ya le pagué' }))
    await waitFor(() => expect(splitService.nudge).toHaveBeenCalledWith(9))
    expect(friendService.list).not.toHaveBeenCalled()
  })
})
