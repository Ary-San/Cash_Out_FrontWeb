import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildPlot, niceTicks } from '@/lib/plot'
import type { PlotSpec } from '@/types/financeAssistant'
import { PlotView } from './PlotView'

const stacked: PlotSpec = {
  title: 'Gasto por mes',
  description: 'Noviembre fue el mes más barato',
  data: [
    { mes: 'Oct', cat: 'Comida', s: 220 },
    { mes: 'Oct', cat: 'Ocio', s: 90 },
    { mes: 'Nov', cat: 'Comida', s: 160 },
    { mes: 'Nov', cat: 'Ocio', s: 60 },
  ],
  layers: [{ mark: 'bar', encoding: { x: { field: 'mes', type: 'category' }, y: { field: 's', type: 'quantitative' }, color: { field: 'cat' } } }],
  axes: { y: { unit: 'PEN' } },
}

describe('motor de gráficos (web)', () => {
  it('es el mismo motor que el de la app: marcas que cubren el maximo y pilas que suman', () => {
    expect(niceTicks(0, 310, 4)).toEqual([0, 100, 200, 300, 400])
    const scene = buildPlot(stacked, 300, 200)
    const comida = scene.bars.find((b) => b.key === 'b0-0-0')!
    const ocio = scene.bars.find((b) => b.key === 'b0-1-0')!
    expect(ocio.y + ocio.h).toBeCloseTo(comida.y, 5)
    expect(scene.legend.map((l) => l.name)).toEqual(['Comida', 'Ocio'])
  })
})

describe('PlotView', () => {
  beforeEach(() => {
    // jsdom no trae matchMedia: con "reducir movimiento" el grafico aparece entero, sin esperar la animacion.
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })

  it('deja el resumen completo para el lector de pantalla y la leyenda a la vista', () => {
    render(<PlotView spec={stacked} />)
    expect(screen.getByText(/^Gráfico\. Gasto por mes\. Noviembre fue el mes más barato\. Oct: Comida S\/\s220\.00, Ocio S\/\s90\.00/)).toBeInTheDocument()
    expect(screen.getByText('Comida')).toBeInTheDocument()
  })

  it('la dona muestra el total en el centro y, al recorrerla, la porcion elegida con su parte', async () => {
    const user = userEvent.setup()
    render(<PlotView spec={{ title: 'Reparto', description: 'Comida pesa 75 %', data: [{ cat: 'Comida', s: 300 }, { cat: 'Ocio', s: 100 }], layers: [{ mark: 'arc', encoding: { theta: { field: 's', unit: 'PEN' }, color: { field: 'cat' } } }] }} />)
    expect(screen.getByText('Total')).toBeInTheDocument()
    expect(screen.getByText(/^S\/\s400\.00$/)).toBeInTheDocument()

    await user.tab()
    await user.keyboard('{End}')
    expect(screen.getByText('25 %')).toBeInTheDocument()
    expect(screen.getByText(/^Ocio: S\/\s100\.00 · 25 %$/)).toBeInTheDocument()
  })

  it('se recorre con las flechas y anuncia cada valor', async () => {
    const user = userEvent.setup()
    render(<PlotView spec={stacked} />)
    const plot = screen.getByRole('group', { name: /Gasto por mes\. Usa las flechas/ })

    await user.tab()
    expect(plot).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByText(/^Oct: Comida S\/\s220\.00, Ocio S\/\s90\.00$/)).toBeInTheDocument()
    await user.keyboard('{End}')
    expect(screen.getByText(/^Nov: Comida S\/\s160\.00, Ocio S\/\s60\.00$/)).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByText(/^Nov: Comida/)).not.toBeInTheDocument()
  })
})
