import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/contexts/authContext'
import { whatsappService } from '@/services/whatsappService'
import type { User } from '@/types/auth'
import { WhatsAppSection } from '@/components/profile/WhatsAppSection'

vi.mock('@/services/whatsappService', () => ({ whatsappService: { status: vi.fn(), link: vi.fn(), unlink: vi.fn() } }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const user = { id: 1, name: 'Ana', email: 'ana@utec.edu.pe', roles: ['USER'], status: 'ACTIVE', birthDate: null, createdAt: '', googleOnly: false, googleLinked: false, emailVerified: true, twoFactorEnabled: true } as User
const base = { linked: false, phone: null, code: null, codeExpiresAt: null, number: '+14155238886', joinText: 'join verde-mar' }

describe('Código de 2FA antes de crear un acceso', () => {
  it('con 2FA, vincular WhatsApp pide el código y lo manda; cancelar no vincula', async () => {
    vi.mocked(whatsappService.status).mockResolvedValue(base)
    vi.mocked(whatsappService.link).mockResolvedValue({ ...base, code: 'CO-123456', codeExpiresAt: new Date(Date.now() + 600_000).toISOString().slice(0, 19) })
    render(<AuthContext.Provider value={{ user, status: 'authenticated' } as AuthContextValue}><WhatsAppSection /></AuthContext.Provider>)

    await userEvent.click(await screen.findByRole('button', { name: /Vincular/ }))
    expect(await screen.findByText('Confirma con tu código')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(whatsappService.link).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('button', { name: /Vincular/ }))
    await userEvent.type(await screen.findByLabelText('Código'), '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(whatsappService.link).toHaveBeenCalledWith('123456'))
  })
})
