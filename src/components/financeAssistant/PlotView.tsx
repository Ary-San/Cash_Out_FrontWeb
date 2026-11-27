import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { buildPlot, pickAt, plotHeight, plotSummary, type PlotBar, type PlotCell, type PlotPoint, type PlotScene, type PlotSlot } from '@/lib/plot'
import type { ColorToken, PlotSpec } from '@/types/financeAssistant'

const ENTER_MS = 750
/** Cuanto se escalona cada grupo de barras al crecer (en fraccion de la animacion). */
const STAGGER = 0.08
/** Cuanto se separa la porcion tocada de la dona. */
const POP = 6
/** Ancho para el primer dibujo, antes de medir (y en entornos sin medidas). */
const FALLBACK_WIDTH = 320

/** Los tokens de color de la gramatica, como variables del tema (cambian solas con claro/oscuro). */
function colorOf(token: ColorToken | 'ink'): string {
  if (token === 'ink') return 'var(--foreground)'
  if (token === 'accent') return 'var(--accent-ink)'
  if (token === 'muted') return 'var(--muted-foreground)'
  return `var(--${token})`
}

const easeOut = (t: number) => 1 - (1 - t) ** 3
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** De 0 a 1 en ENTER_MS al aparecer; con "reducir movimiento", 1 de entrada. */
function useEnter(reduced: boolean): number {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    if (reduced) return
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ENTER_MS)
      setProgress(easeOut(t))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [reduced])
  return reduced ? 1 : progress
}

/**
 * Un grafico de la gramatica del asistente, la version web del de la app.
 * Crece al aparecer: barras desde su base, lineas y areas de izquierda a
 * derecha, puntos con un pequeno rebote, celdas en cascada y la dona
 * llenandose en circulo. Se explora con el puntero o con las flechas: en
 * lineas y barras un cursor recorre el eje; en puntos y celdas se elige el mas
 * cercano; en la dona, la porcion se separa y el centro dice cuanto es. El
 * resumen completo queda para el lector de pantalla, y cada valor recorrido se anuncia.
 */
export function PlotView({ spec }: { spec: PlotSpec }) {
  const reduced = useReducedMotion()
  const progress = useEnter(reduced)
  const id = `plot-${useId().replace(/:/g, '')}`
  const area = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)

  useLayoutEffect(() => {
    const node = area.current
    if (!node) return
    setWidth(node.clientWidth || FALLBACK_WIDTH)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(entry.contentRect.width)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const height = plotHeight(spec)
  const scene = useMemo(() => (width > 0 ? buildPlot(spec, width, height, measureText) : null), [spec, width, height])
  const interactive = !!scene && scene.pick !== 'none' && scene.slots.length > 0
  const slot = scene && selected !== null ? scene.slots[selected] : null
  const dimmed = (index: number) => !!scene?.highlight && selected !== null && index !== selected

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    if (!scene || !interactive) return
    const rect = event.currentTarget.getBoundingClientRect()
    const hit = pickAt(scene, event.clientX - rect.left, event.clientY - rect.top)
    if (hit !== null || scene.pick === 'angle') setSelected(hit)
  }

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!scene || !interactive) return
    const last = scene.slots.length - 1
    const current = selected ?? -1
    const forward = scene.pick === 'y' ? ['ArrowDown'] : ['ArrowRight', 'ArrowDown']
    const back = scene.pick === 'y' ? ['ArrowUp'] : ['ArrowLeft', 'ArrowUp']
    let next: number | null | undefined
    if (forward.includes(event.key)) next = Math.min(last, current + 1)
    else if (back.includes(event.key)) next = Math.max(0, current < 0 ? 0 : current - 1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    else if (event.key === 'Escape') next = null
    if (next === undefined) return
    event.preventDefault()
    setSelected(next)
  }

  const announce = slot ? `${slot.label}: ${slot.values.map((v) => (v.name === slot.label ? v.text : `${v.name} ${v.text}`)).join(', ')}` : ''

  return (
    <figure className="space-y-2 rounded-2xl border bg-card p-4">
      <figcaption className="text-sm font-medium">{spec.title}</figcaption>
      <p className="sr-only">{scene ? plotSummary(spec, scene) : spec.description}</p>
      <div
        ref={area}
        role={interactive ? 'group' : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-label={interactive ? `${spec.title}. Usa las flechas para recorrer los valores.` : undefined}
        onKeyDown={onKey}
        onPointerDown={pick}
        onPointerMove={(event) => {
          // Con mouse, el cursor sigue al puntero; con el dedo, solo mientras se arrastra. En la dona se elige al tocar.
          if (scene?.pick !== 'angle' && (event.pointerType === 'mouse' || event.buttons > 0)) pick(event)
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse' && scene?.pick !== 'angle') setSelected(null)
        }}
        onBlur={() => setSelected(null)}
        className="relative touch-pan-y rounded-lg outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        style={{ height }}
      >
        {scene ? (
          <>
            <svg width={scene.width} height={scene.height} aria-hidden="true" className="block overflow-visible">
              <defs>
                <clipPath id={`${id}-reveal`}>
                  <rect x={0} y={0} height={scene.height} width={scene.width * progress} />
                </clipPath>
                {scene.center ? (
                  <mask id={`${id}-ring`}>
                    <Fill scene={scene} progress={progress} />
                  </mask>
                ) : null}
              </defs>
              <Axes scene={scene} />
              {scene.cells.map((cell) => (
                <Cell key={cell.key} cell={cell} progress={progress} dim={dimmed(cell.slot)} />
              ))}
              {scene.bars.map((bar) => (
                <Bar key={bar.key} bar={bar} scene={scene} progress={progress} dim={dimmed(bar.slot)} />
              ))}
              <g clipPath={`url(#${id}-reveal)`}>
                {scene.areas.map((a) => (
                  <path key={a.key} d={a.d} fill={colorOf(a.color)} fillOpacity={0.18} />
                ))}
                {scene.lines.map((line) => (
                  <path key={line.key} d={line.d} stroke={colorOf(line.color)} strokeWidth={2.25} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                ))}
                {scene.rules.map((rule) => (
                  <line key={rule.key} x1={rule.x1} y1={rule.y1} x2={rule.x2} y2={rule.y2} stroke={colorOf(rule.color)} strokeWidth={1.5} opacity={dimmed(rule.slot) ? 0.35 : 1} />
                ))}
                {scene.refLines.map((ref) => (
                  <line key={ref.key} x1={ref.x1} y1={ref.y1} x2={ref.x2} y2={ref.y2} stroke={colorOf(ref.color)} strokeWidth={1.5} strokeDasharray="5 4" />
                ))}
              </g>
              {scene.slices.length > 0 ? (
                <g mask={`url(#${id}-ring)`}>
                  {scene.slices.map((slice) => {
                    const active = slice.slot === selected
                    return (
                      <path
                        key={slice.key}
                        d={slice.d}
                        fill={colorOf(slice.color)}
                        stroke="var(--card)"
                        strokeWidth={1.5}
                        opacity={dimmed(slice.slot) ? 0.4 : 1}
                        className="transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none"
                        style={{ transform: active ? `translate(${(Math.cos(slice.mid) * POP).toFixed(2)}px, ${(Math.sin(slice.mid) * POP).toFixed(2)}px)` : undefined }}
                      />
                    )
                  })}
                </g>
              ) : null}
              {slot && (scene.pick === 'x' || scene.pick === 'y') ? (
                scene.pick === 'y' ? (
                  <line x1={scene.box.left} x2={scene.box.right} y1={slot.pos} y2={slot.pos} stroke="var(--muted-foreground)" strokeDasharray="3 3" />
                ) : (
                  <line x1={slot.pos} x2={slot.pos} y1={scene.box.top} y2={scene.box.bottom} stroke="var(--muted-foreground)" strokeDasharray="3 3" />
                )
              ) : null}
              {scene.points.map((point) => (
                <Dot key={point.key} point={point} progress={progress} active={point.slot === selected} dim={scene.pick === 'xy' && dimmed(point.slot)} />
              ))}
              <Labels scene={scene} progress={progress} />
              {scene.center ? <Center scene={scene} slot={slot} /> : null}
            </svg>
            {slot && scene.pick !== 'angle' ? <Tooltip scene={scene} slot={slot} /> : null}
          </>
        ) : null}
      </div>
      <p aria-live="polite" className="sr-only">{announce}</p>
      {scene?.ramp ? (
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
          <span>{scene.ramp.min}</span>
          {[0.12, 0.34, 0.56, 0.78, 1].map((step) => (
            <span key={step} className="size-3 rounded-[3px]" style={{ backgroundColor: colorOf(scene.ramp!.color), opacity: step }} />
          ))}
          <span>{scene.ramp.max}</span>
        </div>
      ) : null}
      {scene && scene.legend.length > 0 ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {scene.legend.map((item) => (
            <li key={item.name} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: colorOf(item.color) }} />
              {item.name}
            </li>
          ))}
        </ul>
      ) : null}
    </figure>
  )
}

/** Ancho aproximado de un texto de 10-11 px: alcanza para dejar sitio a las etiquetas. */
function measureText(text: string): number {
  return text.length * 6.2
}

/** Ejes con sus marcas y la grilla del eje de valores. En la grilla de calor, solo los nombres de filas y columnas. */
function Axes({ scene }: { scene: PlotScene }) {
  const { box, horizontal } = scene
  if (scene.kind === 'arc') return null
  if (scene.kind === 'grid') {
    return (
      <g className="fill-muted-foreground" fontSize={10}>
        {scene.valueTicks.map((tick, i) => (
          <text key={`r${i}`} x={box.left - 6} y={tick.pos + 3.5} textAnchor="end">{tick.label}</text>
        ))}
        {scene.domainTicks.map((tick, i) => (
          <text key={`c${i}`} x={tick.pos} y={box.bottom + 14} textAnchor="middle">{tick.label}</text>
        ))}
      </g>
    )
  }
  return (
    <g className="fill-muted-foreground tabular-nums" fontSize={10}>
      {scene.valueTicks.map((tick) =>
        horizontal ? (
          <g key={`v${tick.pos}`}>
            <line x1={tick.pos} x2={tick.pos} y1={box.top} y2={box.bottom} stroke="var(--border)" />
            <text x={tick.pos} y={box.bottom + 14} textAnchor="middle">{tick.label}</text>
          </g>
        ) : (
          <g key={`v${tick.pos}`}>
            <line x1={box.left} x2={box.right} y1={tick.pos} y2={tick.pos} stroke="var(--border)" />
            <text x={box.left - 6} y={tick.pos + 3.5} textAnchor="end">{tick.label}</text>
          </g>
        ),
      )}
      {scene.domainTicks.map((tick, i) =>
        horizontal ? (
          <text key={`d${i}`} x={box.left - 8} y={tick.pos + 3.5} fontSize={11} textAnchor="end">{tick.label}</text>
        ) : (
          <text key={`d${i}`} x={tick.pos} y={box.bottom + 15} textAnchor="middle">{tick.label}</text>
        ),
      )}
    </g>
  )
}

/** La mascara que llena la dona en circulo: un trazo grueso que se alarga desde las 12 en punto. */
function Fill({ scene, progress }: { scene: PlotScene; progress: number }) {
  const { x, y, r0, r1 } = scene.center!
  const r = (r0 + r1) / 2
  const circumference = 2 * Math.PI * r
  return (
    <circle
      cx={x}
      cy={y}
      r={r}
      fill="none"
      stroke="#fff"
      strokeWidth={r1 - r0 + POP * 2 + 4}
      strokeDasharray={`${circumference} ${circumference}`}
      strokeDashoffset={circumference * (1 - progress)}
      transform={`rotate(-90 ${x} ${y})`}
    />
  )
}

/** Una barra que crece desde su base; cada grupo arranca un poco despues que el anterior. */
function Bar({ bar, scene, progress, dim }: { bar: PlotBar; scene: PlotScene; progress: number; dim: boolean }) {
  const slots = Math.max(scene.slots.length, 1)
  const local = clamp01(progress * (1 + STAGGER * slots) - STAGGER * bar.slot)
  let geometry: { x: number; y: number; width: number; height: number }
  if (scene.horizontal) {
    const from = Math.min(Math.max(bar.base, bar.x), bar.x + bar.w)
    geometry = { x: from + (bar.x - from) * local, width: bar.w * local, y: bar.y, height: bar.h }
  } else {
    const from = Math.min(Math.max(bar.base, bar.y), bar.y + bar.h)
    geometry = { x: bar.x, width: bar.w, y: from + (bar.y - from) * local, height: bar.h * local }
  }
  return (
    <>
      <rect {...geometry} rx={Math.min(4, bar.w / 2, bar.h / 2)} fill={colorOf(bar.color)} opacity={dim ? 0.35 : 1} className="transition-opacity duration-150" />
      {bar.label ? (
        // El valor aparece cuando la barra termina de crecer.
        <text x={bar.x + bar.w + 6} y={bar.y + bar.h / 2 + 3.5} fontSize={10} opacity={clamp01((progress - 0.85) / 0.15)} className="fill-muted-foreground tabular-nums">{bar.label}</text>
      ) : null}
    </>
  )
}

/** Una celda de la grilla de calor: aparece en cascada desde la esquina superior izquierda. */
function Cell({ cell, progress, dim }: { cell: PlotCell; progress: number; dim: boolean }) {
  const local = clamp01(progress * 1.6 - cell.order * 0.6)
  return <rect x={cell.x} y={cell.y} width={cell.w} height={cell.h} rx={3} fill={colorOf(cell.color)} opacity={cell.opacity * local * (dim ? 0.4 : 1)} className="transition-opacity duration-150" />
}

/** Un punto que aparece al final de la animacion, con un pequeno rebote. */
function Dot({ point, progress, active, dim }: { point: PlotPoint; progress: number; active: boolean; dim: boolean }) {
  const t = clamp01((progress - 0.55) / 0.45)
  // Pasa un poco del tamano final y vuelve: el rebote.
  const bounce = t < 0.7 ? (t / 0.7) * 1.18 : 1.18 - ((t - 0.7) / 0.3) * 0.18
  return <circle cx={point.cx} cy={point.cy} r={point.r * (active ? 1.35 : 1) * bounce} fill={colorOf(point.color)} stroke="var(--card)" strokeWidth={1.5} opacity={dim ? 0.3 : 1} />
}

/** Textos y nombres de las anotaciones: aparecen al final, cuando ya esta dibujado lo que senalan. */
function Labels({ scene, progress }: { scene: PlotScene; progress: number }) {
  if (scene.texts.length === 0 && !scene.refLines.some((ref) => ref.label)) return null
  return (
    <g opacity={clamp01((progress - 0.8) / 0.2)} fontSize={10}>
      {scene.refLines.map((ref) =>
        ref.label ? (
          <text key={ref.key} x={ref.label.x} y={ref.label.y} fontWeight={600} fill={colorOf(ref.color)} textAnchor={ref.label.anchor}>{ref.label.text}</text>
        ) : null,
      )}
      {scene.texts.map((text) => (
        <g key={text.key}>
          {text.dot ? <circle cx={text.dot.x} cy={text.dot.y} r={3.5} fill={colorOf(text.color)} stroke="var(--card)" strokeWidth={1.5} /> : null}
          <text x={text.x} y={text.y} fontWeight={text.dot ? 600 : 400} fill={colorOf(text.color)} textAnchor={text.anchor} className="tabular-nums">{text.text}</text>
        </g>
      ))}
    </g>
  )
}

/** El centro de la dona: el total, o la porcion elegida con su monto y su parte. */
function Center({ scene, slot }: { scene: PlotScene; slot: PlotSlot | null }) {
  const { x, y } = scene.center!
  const [amount, share] = slot ? slot.values[0].text.split(' · ') : [scene.center!.total, null]
  return (
    <g textAnchor="middle" className="tabular-nums">
      <text x={x} y={y - 12} fontSize={10} className="fill-muted-foreground">{slot ? slot.label : 'Total'}</text>
      <text x={x} y={y + 5} fontSize={14} fontWeight={600} className="fill-foreground">{amount}</text>
      {share ? <text x={x} y={y + 20} fontSize={10} className="fill-muted-foreground">{share}</text> : null}
    </g>
  )
}

/** La etiqueta al elegir: el lugar y lo que vale cada cosa ahi. Se queda dentro del grafico. */
function Tooltip({ scene, slot }: { scene: PlotScene; slot: PlotSlot }) {
  const width = 176
  const tall = 30 + slot.values.length * 18
  const style =
    scene.pick === 'y'
      ? { top: Math.min(Math.max(slot.pos - 20, 0), scene.height - tall), right: 0 }
      : scene.pick === 'xy'
        ? {
            // Encima del punto o la celda si hay sitio; si no, debajo.
            top: slot.at.y - tall - 10 >= 0 ? slot.at.y - tall - 10 : Math.min(slot.at.y + 12, scene.height - tall),
            left: Math.min(Math.max(slot.at.x - width / 2, 0), scene.width - width),
          }
        : { top: 0, left: Math.min(Math.max(slot.pos - width / 2, 0), scene.width - width) }
  return (
    <div aria-hidden="true" className="pointer-events-none absolute space-y-1 rounded-xl border bg-popover px-2.5 py-2 text-xs shadow-sm" style={{ width, ...style }}>
      <p className="font-medium">{slot.label}</p>
      {slot.values.map((value, i) => (
        <p key={`${value.name}-${i}`} className="flex items-center gap-1.5">
          <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: colorOf(value.color) }} />
          <span className="flex-1 truncate text-muted-foreground">{value.name}</span>
          <span className="font-medium tabular-nums">{value.text}</span>
        </p>
      ))}
    </div>
  )
}
