import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { subscriptionService } from '@/services/subscriptionService'
import type { Subscription } from '@/types/subscriptions'
import SubscriptionsPage from './SubscriptionsPage'

vi.mock('@/services/subscriptionService', () => ({
  subscriptionService: { list: vi.fn(), scan: vi.fn(), markCancelled: vi.fn(), dismiss: vi.fn(), feedback: vi.fn(), comparison: vi.fn() },
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const base = { source: 'EMAIL', evidence: 1, lastEvent: 'CHARGE', currency: 'PEN', period: 'MONTHLY' } as const

describe('Suscripciones', () => {
  beforeEach(() => vi.clearAllMocks())

  it('muestra el total, el estado y deja buscar en los correos y marcar "ya la cancelé"', async () => {
    vi.mocked(subscriptionService.list).mockResolvedValue({
      monthlyPen: 64.8, yearlyPen: 777.6, monthlyUsd: 20, engine: 'LEGACY',
      subscriptions: [
        { id: 1, service: 'Netflix', amount: 44.9, currency: 'PEN', period: 'MONTHLY', lastChargeDate: '2026-11-10', nextExpectedDate: '2026-12-10', status: 'ACTIVE', source: 'EMAIL', evidence: 3, lastEvent: 'CHARGE', lastEventDate: '2026-11-10' },
        { id: 2, service: 'ChatGPT', amount: 20, currency: 'USD', period: 'MONTHLY', lastChargeDate: null, nextExpectedDate: null, status: 'PAYMENT_FAILED', source: 'EMAIL', evidence: 2, lastEvent: 'PAYMENT_FAILED', lastEventDate: '2026-11-20' },
      ],
    })
    vi.mocked(subscriptionService.scan).mockResolvedValue({ mailsRead: 40, found: 2 })
    vi.mocked(subscriptionService.markCancelled).mockResolvedValue({} as never)
    render(<MemoryRouter><SubscriptionsPage /></MemoryRouter>)

    const list = await screen.findByRole('list', { name: 'Tus suscripciones' })
    expect(within(list).getByText('Pago rechazado')).toBeInTheDocument()
    expect(within(list).getByText(/Último correo: .*\(pago rechazado\)/)).toBeInTheDocument()
    expect(screen.getByText(/US\$\s?20\.00/, { selector: 'span' })).toBeInTheDocument()
    expect(subscriptionService.comparison).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('radio', { name: '6 meses' }))
    await userEvent.click(screen.getByRole('button', { name: 'Buscar mis suscripciones' }))
    await waitFor(() => expect(subscriptionService.scan).toHaveBeenCalledWith(6))

    await userEvent.click(within(list).getAllByRole('button', { name: 'Ya la cancelé' })[0])
    await waitFor(() => expect(subscriptionService.markCancelled).toHaveBeenCalledWith(1))
  })

  it('separa lo que falta confirmar y los pagos fijos; cada una dice por qué se detectó y acepta correcciones', async () => {
    const probable: Subscription = {
      ...base, id: 3, service: 'Gimnasio Fuerza', amount: 99, lastChargeDate: '2026-11-20', nextExpectedDate: null, status: 'ACTIVE',
      lastEventDate: '2026-11-20', engine: 'SIE', lifecycle: 'ACTIVE', billing: 'PAYMENT_FAILED', requiresReview: true, kind: 'SUBSCRIPTION',
      proofs: [{ type: 'ACTIVE_PLAN', quote: 'tu membresía mensual', date: '2026-11-20', source: 'EMAIL', messageId: 'm1' }],
    }
    const confirmed: Subscription = {
      ...base, id: 4, service: 'Spotify Premium', amount: 20.9, lastChargeDate: '2026-11-18', nextExpectedDate: '2026-12-18', status: 'ACTIVE',
      lastEventDate: '2026-11-18', engine: 'SIE', lifecycle: 'CANCELLED', billing: 'PAID', accessUntil: '2026-12-10', requiresReview: false,
      kind: 'SUBSCRIPTION', proofs: [{ type: 'AUTO_RENEWAL', quote: 'se renovará automáticamente', date: '2026-11-18', source: 'EMAIL', messageId: 'm2' }],
    }
    const bill: Subscription = {
      ...base, id: 5, service: 'WIN Internet', amount: 58.65, lastChargeDate: '2026-11-28', nextExpectedDate: '2026-12-28', status: 'ACTIVE',
      source: 'MOVEMENTS', lastEventDate: '2026-11-28', engine: 'SIE', lifecycle: 'ACTIVE', billing: 'PAID', requiresReview: false, kind: 'RECURRING_BILL',
    }
    vi.mocked(subscriptionService.list).mockResolvedValue({
      monthlyPen: 0, yearlyPen: 0, monthlyUsd: 0, billsMonthlyPen: 58.65, engine: 'SIE', subscriptions: [probable, confirmed, bill],
    })
    vi.mocked(subscriptionService.feedback).mockResolvedValue(null)
    render(<MemoryRouter><SubscriptionsPage /></MemoryRouter>)

    const toConfirm = await screen.findByRole('list', { name: 'Suscripciones por confirmar' })
    expect(within(toConfirm).getByText('Pago rechazado')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Pagos fijos de servicios' })).getByText('WIN Internet')).toBeInTheDocument()
    const mine = screen.getByRole('list', { name: 'Tus suscripciones' })
    expect(within(mine).getByText('Cancelada')).toBeInTheDocument()
    expect(within(mine).getByText(/Acceso hasta:/)).toBeInTheDocument()
    expect(within(mine).queryByRole('button', { name: 'Ya la cancelé' })).not.toBeInTheDocument()

    await userEvent.click(within(toConfirm).getByText('¿Por qué la detectamos?'))
    expect(within(toConfirm).getByText('tu membresía mensual')).toBeInTheDocument()

    await userEvent.click(within(toConfirm).getByRole('button', { name: 'Es una compra única' }))
    await waitFor(() => expect(subscriptionService.feedback).toHaveBeenCalledWith(3, 'ONE_TIME'))
    await userEvent.click(within(mine).getByRole('button', { name: 'No es una suscripción' }))
    await waitFor(() => expect(subscriptionService.feedback).toHaveBeenCalledWith(4, 'ONE_TIME'))
  })

  it('con el motor nuevo en prueba, muestra qué cambiaría frente a la lista de ahora', async () => {
    vi.mocked(subscriptionService.list).mockResolvedValue({ monthlyPen: 0, yearlyPen: 0, monthlyUsd: 0, engine: 'SHADOW', subscriptions: [] })
    vi.mocked(subscriptionService.comparison).mockResolvedValue({
      mode: 'SHADOW', lastRun: '2026-11-28T10:00:00', agreed: [{ service: 'Netflix', detail: null }],
      onlyLegacy: [{ service: 'OXXO INDEPENDENCIA', detail: 'Es un comercio de compras sueltas: comprar seguido ahí no es una suscripción.' }],
      onlySie: [], probable: [{ service: 'Spotify', detail: 'Suscripción probable: 2 cobros mensuales.' }], mergedDuplicates: 1,
    })
    render(<MemoryRouter><SubscriptionsPage /></MemoryRouter>)

    const legacyOnly = await screen.findByRole('region', { name: 'No las considera suscripciones' })
    expect(within(legacyOnly).getByText('OXXO INDEPENDENCIA')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Las ve probables (te pediría confirmarlas)' })).toHaveTextContent('Spotify')
    expect(screen.getByText(/Coinciden en 1\. Junta 1 repetida\./)).toBeInTheDocument()
  })
})
