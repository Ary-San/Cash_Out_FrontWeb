import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { financeAssistantService } from '@/services/financeAssistantService'
import type { PlotSpec } from '@/types/financeAssistant'
import AssistantPage from './AssistantPage'

vi.mock('@/services/financeAssistantService', () => ({ financeAssistantService: { status: vi.fn(), chat: vi.fn() } }))

const donut: PlotSpec = {
  title: 'Gastos de noviembre',
  description: 'Comida se llevó el 75 %',
  data: [{ cat: 'Comida', s: 300 }, { cat: 'Transporte', s: 100 }],
  layers: [{ mark: 'arc', encoding: { theta: { field: 's', unit: 'PEN' }, color: { field: 'cat' } } }],
}

describe('AssistantPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(financeAssistantService.status).mockResolvedValue({ available: true, remaining: 30 })
    // jsdom no trae matchMedia: con "reducir movimiento" los graficos aparecen enteros.
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })

  it('una pregunta sugerida trae la respuesta, su grafico (tambien en texto) y descuenta el cupo', async () => {
    vi.mocked(financeAssistantService.chat).mockResolvedValue({
      reply: 'Gastaste más en Comida: S/ 300.',
      remaining: 29,
      blocks: [{ kind: 'text', markdown: 'Gastaste más en **Comida**: S/ 300.' }, { kind: 'plot', id: 'b1', spec: donut }],
    })
    render(<AssistantPage />)

    await userEvent.click(await screen.findByRole('button', { name: '¿En qué gasté más este mes?' }))

    expect(financeAssistantService.chat).toHaveBeenCalledWith([{ role: 'user', content: '¿En qué gasté más este mes?' }])
    expect(await screen.findByText('Comida', { selector: 'strong' })).toBeInTheDocument()
    expect(screen.getByText('Gastos de noviembre')).toBeInTheDocument()
    expect(screen.getByText(/Gráfico\. Gastos de noviembre\. Comida se llevó el 75 %\. Comida: S\/\s300\.00 · 75 %/)).toBeInTheDocument()
    expect(screen.getByText('Transporte')).toBeInTheDocument()
    expect(screen.getByText('Te quedan 29 preguntas hoy')).toBeInTheDocument()
  })

  it('con Enter envia la pregunta y, si se acabo el cupo, lo dice y la devuelve al campo', async () => {
    vi.mocked(financeAssistantService.chat).mockRejectedValue(new ApiError({ kind: 'http', status: 429 }))
    render(<AssistantPage />)

    await userEvent.type(await screen.findByLabelText('Tu pregunta'), '¿cuánto ahorré?{Enter}')

    expect(await screen.findByText('Llegaste al límite de preguntas de hoy. Mañana puedes seguir.')).toBeInTheDocument()
    expect(screen.getByLabelText('Tu pregunta')).toHaveValue('¿cuánto ahorré?')
  })

  it('sin la clave de Claude en el servidor avisa que no esta activo', async () => {
    vi.mocked(financeAssistantService.status).mockResolvedValue({ available: false, remaining: 0 })
    render(<AssistantPage />)

    expect(await screen.findByText(/todavía no está activo/)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByLabelText('Tu pregunta')).not.toBeInTheDocument())
  })

  it('dibuja el avance de la meta con la linea del objetivo', async () => {
    vi.mocked(financeAssistantService.chat).mockResolvedValue({
      reply: 'Vas en S/ 300 de S/ 1,200.',
      remaining: 29,
      blocks: [
        {
          kind: 'plot',
          id: 'b1',
          spec: {
            title: 'Tu meta del viaje',
            description: 'Llevas la cuarta parte',
            data: [{ mes: 'Oct', s: 120 }, { mes: 'Nov', s: 300 }],
            layers: [{ mark: 'bar', encoding: { x: { field: 'mes', type: 'category' }, y: { field: 's', type: 'quantitative' } } }],
            axes: { y: { unit: 'PEN' } },
            annotations: [{ type: 'rule', axis: 'y', value: 1200, label: 'Objetivo' }],
          },
        },
      ],
    })
    render(<AssistantPage />)

    await userEvent.click(await screen.findByRole('button', { name: '¿Voy a llegar a mi meta?' }))

    expect(await screen.findByText('Tu meta del viaje')).toBeInTheDocument()
    expect(screen.getByText('Objetivo')).toBeInTheDocument()
    expect(screen.getByText(/Llevas la cuarta parte\. Oct: S\/\s120\.00\. Nov: S\/\s300\.00/)).toBeInTheDocument()
  })

  it('una pregunta simple se responde solo con texto', async () => {
    vi.mocked(financeAssistantService.chat).mockResolvedValue({ reply: 'Tienes S/ 1,392.50.', remaining: 29, blocks: [{ kind: 'text', markdown: 'Tienes **S/ 1,392.50**.' }] })
    render(<AssistantPage />)
    await userEvent.type(await screen.findByLabelText('Tu pregunta'), '¿cuánto tengo?{Enter}')
    expect(await screen.findByText('S/ 1,392.50', { selector: 'strong' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('cifras, tabla, ranking, comparacion, linea de tiempo, consejo y plan se dibujan en orden', async () => {
    vi.mocked(financeAssistantService.chat).mockResolvedValue({
      reply: 'Resumen',
      remaining: 29,
      blocks: [
        { kind: 'metrics', id: 'b1', items: [{ label: 'Gastaste', value: 305, unit: 'PEN', delta: -0.26, deltaLabel: 'vs octubre', higherIsGood: false }] },
        { kind: 'table', id: 'b2', columns: [{ key: 'd', label: 'Gasto' }, { key: 'm', label: 'Monto', unit: 'PEN' }], rows: [{ d: 'Zapatillas', m: 320 }, { d: 'Chifa', m: 42.5 }] },
        { kind: 'ranking', id: 'b3', unit: 'PEN', items: [{ label: 'Comida', value: 160 }, { label: 'Ocio', value: 60 }] },
        { kind: 'comparison', id: 'b4', left: { title: 'Octubre', items: [{ label: 'Gasto', value: 410, unit: 'PEN' }] }, right: { title: 'Noviembre', items: [{ label: 'Gasto', value: 305, unit: 'PEN' }] }, verdict: 'Noviembre fue mejor.' },
        { kind: 'timeline', id: 'b5', items: [{ date: '2026-11-02', title: 'Compraste AAPL', tone: 'gain' }, { date: '2026-11-20', title: 'Vendiste BTC', tone: 'loss' }] },
        { kind: 'callout', id: 'b6', tone: 'warning', markdown: 'Vas a pasarte del **presupuesto**.' },
        { kind: 'steps', id: 'b7', items: [{ title: 'Separa S/ 100 cada quincena' }, { title: 'Revisa el ocio' }] },
      ],
    })
    render(<AssistantPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Compara mis últimos 3 meses' }))

    expect(await screen.findByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Monto' })).toBeInTheDocument()
    expect(screen.getByText(/Gastaste: S\/\s305.*−26 % vs octubre/)).toBeInTheDocument()
    expect(screen.getByText('Noviembre fue mejor.')).toBeInTheDocument()
    expect(screen.getByText('Ojo:')).toBeInTheDocument()
    expect(screen.getByText('Separa S/ 100 cada quincena')).toBeInTheDocument()
  })
})
