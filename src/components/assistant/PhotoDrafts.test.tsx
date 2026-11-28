import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { assistantService } from '@/services/assistantService'
import type { Draft } from '@/types/assistant'
import { AssistantComposer } from './AssistantComposer'

vi.mock('@/services/assistantService', () => ({ assistantService: { drafts: vi.fn(), confirm: vi.fn(), photo: vi.fn() } }))
vi.mock('@/lib/photo', () => ({ shrinkPhoto: vi.fn(async (file: File) => file) }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const tambo: Draft = {
  kind: 'EXPENSE', description: 'Tambo', amount: 18.5, currency: 'PEN', date: '2026-11-27', paymentMethod: 'CARD', category: 'FOOD',
  confidence: 0.9, alternatives: [], source: 'CLAUDE', warnings: ['FROM_PHOTO'], ruc: null, receiptRef: null, alreadyRegisteredAt: null,
}

describe('Foto de la boleta', () => {
  beforeEach(() => vi.clearAllMocks())

  it('subir la foto da la tarjeta para revisar, con el aviso de que salió de una foto', async () => {
    vi.mocked(assistantService.photo).mockResolvedValue([tambo])
    render(<AssistantComposer onSaved={vi.fn()} />)

    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'boleta.jpg', { type: 'image/jpeg' })
    await userEvent.upload(screen.getByLabelText('Foto de una boleta, voucher o captura de Yape'), file)

    await waitFor(() => expect(assistantService.photo).toHaveBeenCalledWith(file))
    expect(await screen.findByDisplayValue('Tambo')).toBeInTheDocument()
    expect(screen.getByText('Leído de una foto: revisa el monto y la fecha antes de guardar.')).toBeInTheDocument()
  })
})
