import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { budgetService } from '@/services/budgetService'
import { notificationService } from '@/services/notificationService'
import type { Budget } from '@/types/budgets'
import type { AppNotification } from '@/types/notifications'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import { BudgetsCard } from './BudgetsCard'

vi.mock('@/services/budgetService', () => ({ budgetService: { list: vi.fn(), set: vi.fn(), remove: vi.fn() } }))
vi.mock('@/services/notificationService', () => ({ notificationService: { list: vi.fn(), unread: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const food: Budget = { category: 'FOOD', name: 'Comida', limit: 300, spent: 255, remaining: 45, share: 0.85 }
const leisure: Budget = { category: 'LEISURE', name: 'Ocio', limit: 100, spent: 130, remaining: 0, share: 1.3 }

describe('BudgetsCard', () => {
  beforeEach(() => vi.clearAllMocks())

  it('muestra cuanto queda y avisa cuando uno se paso', async () => {
    vi.mocked(budgetService.list).mockResolvedValue([food, leisure])
    render(<BudgetsCard />)
    const rows = within(await screen.findByRole('list', { name: 'Presupuestos' })).getAllByRole('listitem')
    expect(rows[0]).toHaveAccessibleName(/Comida: S\/\s?255\.00 de S\/\s?300\.00, 85 %/)
    expect(within(rows[0]).getByText(/Te quedan S\/\s?45\.00 · 85 %/)).toBeInTheDocument()
    expect(within(rows[1]).getByText(/Te pasaste por S\/\s?30\.00/)).toBeInTheDocument()
  })

  it('el dialogo guarda solo lo que cambio y quita lo que se dejo vacio', async () => {
    vi.mocked(budgetService.list).mockResolvedValue([food, leisure])
    vi.mocked(budgetService.set).mockResolvedValue(food)
    vi.mocked(budgetService.remove).mockResolvedValue()
    render(<BudgetsCard />)
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Presupuestos por categoría' })
    await userEvent.type(within(dialog).getByLabelText('Transporte'), '80,50')
    await userEvent.clear(within(dialog).getByLabelText('Ocio'))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(budgetService.remove).toHaveBeenCalledWith('LEISURE'))
    expect(budgetService.set).toHaveBeenCalledTimes(1)
    expect(budgetService.set).toHaveBeenCalledWith('TRANSPORT', 80.5)
  })
})

describe('NotificationBell', () => {
  beforeEach(() => vi.clearAllMocks())

  const alert: AppNotification = { id: 7, type: 'BUDGET', title: 'Vas en el 85 % de tu presupuesto de Comida', body: 'Llevas S/ 255.00 de S/ 300.00.', link: '/resumen', read: false, createdAt: new Date().toISOString() }

  it('cuenta los sin leer y al tocar uno lo marca y lleva a su pantalla', async () => {
    vi.mocked(notificationService.unread).mockResolvedValue(1)
    vi.mocked(notificationService.list).mockResolvedValue({ content: [alert] } as never)
    vi.mocked(notificationService.markRead).mockResolvedValue()
    render(
      <MemoryRouter initialEntries={['/movimientos']}>
        <Routes>
          <Route path="/movimientos" element={<NotificationBell />} />
          <Route path="/resumen" element={<p>Pantalla del resumen</p>} />
        </Routes>
      </MemoryRouter>,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Avisos: 1 sin leer' }))
    await userEvent.click(await screen.findByRole('button', { name: /Vas en el 85 %/ }))
    expect(notificationService.markRead).toHaveBeenCalledWith(7)
    expect(await screen.findByText('Pantalla del resumen')).toBeInTheDocument()
  })
})
