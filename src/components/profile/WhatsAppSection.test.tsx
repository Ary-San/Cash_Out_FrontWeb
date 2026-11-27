import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { formatCountdown, formatPhone, secondsLeft, waLink } from '@/lib/whatsapp'
import { whatsappService } from '@/services/whatsappService'
import { WhatsAppSection } from './WhatsAppSection'

vi.mock('@/services/whatsappService', () => ({ whatsappService: { status: vi.fn(), link: vi.fn(), unlink: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const base = { linked: false, phone: null, code: null, codeExpiresAt: null, number: '+14155238886', joinText: 'join verde-mar' }

describe('WhatsApp: reglas', () => {
  it('arma el link con el mensaje, muestra el numero legible y cuenta en hora de Lima', () => {
    expect(waLink('+14155238886', 'join verde-mar')).toBe('https://wa.me/14155238886?text=join%20verde-mar')
    expect(formatPhone('+51999888777')).toBe('+51 999 888 777')
    expect(secondsLeft('2026-11-26T10:05:00', Date.parse('2026-11-26T15:00:00Z'))).toBe(300)
    expect(formatCountdown(65)).toBe('1:05')
  })
})

describe('WhatsAppSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('sin vincular: el link para unirse y, al vincular, el codigo con su link de WhatsApp', async () => {
    vi.mocked(whatsappService.status).mockResolvedValue(base)
    const lima = new Date(Date.now() + 10 * 60_000 - 5 * 3600_000).toISOString().slice(0, 19)
    vi.mocked(whatsappService.link).mockResolvedValue({ ...base, code: 'CO-123456', codeExpiresAt: lima })
    render(<WhatsAppSection />)

    expect(await screen.findByRole('link', { name: 'Mandar el mensaje' })).toHaveAttribute('href', 'https://wa.me/14155238886?text=join%20verde-mar')
    await userEvent.click(screen.getByRole('button', { name: 'Vincular' }))

    expect(await screen.findByText('CO-123456')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mandar el código por WhatsApp' })).toHaveAttribute('href', 'https://wa.me/14155238886?text=CO-123456')
    expect(screen.getByRole('timer')).toHaveTextContent(/Vence en \d+:\d{2}/)
  })

  it('vinculado: muestra el numero enmascarado y desvincula tras confirmar', async () => {
    vi.mocked(whatsappService.status).mockResolvedValue({ ...base, linked: true, phone: '+51 9•• ••• 777' })
    render(<WhatsAppSection />)

    expect(await screen.findByText('Vinculado a +51 9•• ••• 777')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Desvincular' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Desvincular' }))
    await waitFor(() => expect(whatsappService.unlink).toHaveBeenCalled())
  })
})
