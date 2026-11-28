import { http } from '@/api/client'
import type { ConfirmDraftRequest, ConfirmDraftResponse, Draft } from '@/types/assistant'

export const assistantService = {
  /** Tarjetas para confirmar a partir de una frase; el backend no guarda nada todavia. */
  async drafts(text: string, signal?: AbortSignal): Promise<Draft[]> {
    const { data } = await http.post<{ drafts: Draft[] }>('/assistant/drafts', { text }, { signal })
    return data.drafts
  },

  /** Tarjetas a partir de la foto de una boleta, un voucher o una captura de Yape. La foto no se guarda. */
  async photo(image: Blob, signal?: AbortSignal): Promise<Draft[]> {
    const form = new FormData()
    form.append('image', image, 'comprobante.jpg')
    const { data } = await http.post<{ drafts: Draft[] }>('/assistant/photo', form, { signal, timeout: 60_000 })
    return data.drafts
  },

  /** Guarda una tarjeta revisada: crea el gasto o el ingreso y, si se pidio, aprende la correccion. */
  async confirm(request: ConfirmDraftRequest): Promise<ConfirmDraftResponse> {
    const { data } = await http.post<ConfirmDraftResponse>('/assistant/confirm', request)
    return data
  },
}
