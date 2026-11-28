import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { recapShareText } from '@/lib/recap'
import { recapService } from '@/services/recapService'
import type { MonthlyRecap } from '@/types/recap'
import MonthRecapPage from './MonthRecapPage'

vi.mock('@/services/recapService', () => ({ recapService: { get: vi.fn(), generate: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const facts: MonthlyRecap['facts'] = {
  month: '2026-11', income: 1000, expense: 200, net: 800, savedPercent: 80, movements: 3, previousIncome: 2000, previousExpense: 100,
  categories: [{ category: 'FOOD', name: 'Comida', spent: 150, share: 75, previous: 100, change: 50, budget: 120, overBudget: true }],
  goalsCompleted: 1, goalsInProgress: 2, tokensEarned: 40, badges: ['Primer paso'],
}

describe('Tu mes en Cash-Out', () => {
  beforeEach(() => vi.clearAllMocks())

  it('el texto para compartir no lleva montos', () => {
    const text = recapShareText(facts, 'noviembre de 2026')
    expect(text).toContain('Ahorré el 80 %')
    expect(text).toContain('Comida (75 %)')
    expect(text).toContain('Cumplí una meta')
    expect(text).not.toMatch(/S\/|1000|150|800/)
  })

  it('muestra las cifras y escribe el resumen al pedirlo', async () => {
    vi.mocked(recapService.get).mockResolvedValue({ month: '2026-11', facts, recap: null, canGenerate: true, available: true })
    vi.mocked(recapService.generate).mockResolvedValue({
      month: '2026-11', facts, canGenerate: false, available: true,
      recap: { headline: 'Ahorraste el 80 %', paragraphs: ['Buen mes.', 'Comida subió.'], tip: 'Ponle un tope a Comida.', generatedAt: '2026-11-28T10:00:00' },
    })
    render(<MemoryRouter initialEntries={['/tu-mes?mes=2026-11']}><MonthRecapPage /></MemoryRouter>)

    expect(await screen.findByText(/pasó su presupuesto/)).toBeInTheDocument()
    expect(screen.getByText('(+50 %)')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Escribir mi resumen' }))
    await waitFor(() => expect(recapService.generate).toHaveBeenCalledWith('2026-11'))
    expect(await screen.findByText('Ahorraste el 80 %')).toBeInTheDocument()
    expect(screen.getByText('Ponle un tope a Comida.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Compartir (sin montos)' })).toBeInTheDocument()
  })
})
