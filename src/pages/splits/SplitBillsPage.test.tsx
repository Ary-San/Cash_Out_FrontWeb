import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { previewMyShare } from '@/lib/splits'
import { splitService } from '@/services/splitService'
import type { SplitBill } from '@/types/splits'
import { SplitBillDialog } from '@/components/splits/SplitBillDialog'
import SplitBillsPage from './SplitBillsPage'

vi.mock('@/services/splitService', () => ({
  splitService: { list: vi.fn(), balances: vi.fn(), owed: vi.fn(() => Promise.resolve([])), hint: vi.fn(), create: vi.fn(), setPaid: vi.fn(), setSettled: vi.fn(), nudge: vi.fn(), remove: vi.fn() },
}))
vi.mock('@/services/friendService', () => ({ friendService: { list: vi.fn(() => Promise.resolve({ friends: [], incoming: [], outgoing: [] })) } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const dinner: SplitBill = {
  id: 1, title: 'Cena del sábado', category: 'FOOD', categoryName: 'Comida', total: 90, myShare: 30, paidByMe: true,
  date: '2026-11-21', expenseId: 5, settled: false, pending: 60,
  parts: [
    { id: 11, name: 'Luis', phone: '51987654321', share: 30, payer: false, status: 'PENDING', paidAt: null, reminderUrl: 'https://wa.me/51987654321?text=Hola', friend: false },
    { id: 12, name: 'Pedro', phone: null, share: 30, payer: false, status: 'PAID', paidAt: '2026-11-22T10:00:00', reminderUrl: null, friend: false },
  ],
}
const taxi: SplitBill = {
  id: 2, title: 'Taxi', category: 'TRANSPORT', categoryName: 'Transporte', total: 40, myShare: 20, paidByMe: false,
  date: '2026-11-20', expenseId: null, settled: false, pending: 20,
  parts: [{ id: 21, name: 'Ana', phone: null, share: 20, payer: true, status: 'PENDING', paidAt: null, reminderUrl: null, friend: false }],
}

describe('Cuentas compartidas: reglas', () => {
  it('calcula mi parte como el backend: el céntimo que sobra va a mí', () => {
    expect(previewMyShare(100, 'EQUAL', true, [0, 0])).toBe(33.34)
    expect(previewMyShare(100, 'EQUAL', false, [0, 0])).toBe(0)
    expect(previewMyShare(60, 'AMOUNT', true, [40])).toBe(20)
    expect(previewMyShare(80, 'PERCENT', true, [25])).toBe(60)
    expect(previewMyShare(80, 'AMOUNT', true, [Number.NaN])).toBeNull()
  })
})

describe('SplitBillsPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('muestra los saldos, el recordatorio por WhatsApp y marca "Me pagó"', async () => {
    vi.mocked(splitService.list).mockResolvedValue([dinner, taxi])
    vi.mocked(splitService.balances).mockResolvedValue([
      { name: 'Luis', phone: '51987654321', owesMe: 30, iOwe: 0, net: 30, bills: 1, reminderUrl: 'https://wa.me/51987654321?text=x' },
      { name: 'Ana', phone: null, owesMe: 0, iOwe: 20, net: -20, bills: 1, reminderUrl: null },
    ])
    vi.mocked(splitService.setPaid).mockResolvedValue({ ...dinner, pending: 30 })
    render(<MemoryRouter><SplitBillsPage /></MemoryRouter>)

    const people = await screen.findByRole('list', { name: 'Saldos por persona' })
    expect(within(people).getByText(/Te debe S\/\s?30\.00/)).toBeInTheDocument()
    expect(within(people).getByText(/Le debes S\/\s?20\.00/)).toBeInTheDocument()

    const parts = screen.getByRole('list', { name: 'Partes de Cena del sábado' })
    expect(within(parts).getByRole('link', { name: 'Recordarle a Luis por WhatsApp' })).toHaveAttribute('href', 'https://wa.me/51987654321?text=Hola')
    expect(within(parts).getByText('Pagó')).toBeInTheDocument()
    await userEvent.click(within(parts).getByRole('button', { name: 'Me pagó' }))
    await waitFor(() => expect(splitService.setPaid).toHaveBeenCalledWith(1, 11, true))

    expect(screen.getByText(/Le debes S\/\s?20\.00\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ya le pagué mi parte' })).toBeInTheDocument()
  })

  it('sin cuentas invita a dividir la primera', async () => {
    vi.mocked(splitService.list).mockResolvedValue([])
    vi.mocked(splitService.balances).mockResolvedValue([])
    render(<MemoryRouter><SplitBillsPage /></MemoryRouter>)
    expect(await screen.findByText('Todavía no divides ninguna cuenta')).toBeInTheDocument()
  })
})

describe('SplitBillDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('divide un gasto con los nombres sugeridos y manda las partes', async () => {
    vi.mocked(splitService.create).mockResolvedValue(dinner)
    const onSaved = vi.fn()
    render(
      <SplitBillDialog open onOpenChange={vi.fn()} expense={{ id: 5, amount: 90, description: 'Cena', category: 'FOOD' }} names={['Luis', 'Pedro']} onSaved={onSaved} />,
    )
    expect(screen.getByDisplayValue('Luis')).toBeInTheDocument()
    expect(screen.getByText(/Tu parte: S\/\s?30\.00\. Te deben S\/\s?60\.00\./)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('WhatsApp de Luis (opcional)'), '987654321')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cuenta' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(splitService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        expenseId: 5,
        paidByMe: true,
        mode: 'EQUAL',
        includeMe: true,
        people: [{ name: 'Luis', phone: '987654321', amount: undefined, percent: undefined }, { name: 'Pedro', phone: undefined, amount: undefined, percent: undefined }],
      }),
    )
  })
})
