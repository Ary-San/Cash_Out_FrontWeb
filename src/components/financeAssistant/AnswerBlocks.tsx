import { CircleCheck, Info, Lightbulb, TriangleAlert, type LucideIcon } from 'lucide-react'
import { blockSummary, cell, deltaTone, formatDelta, formatValue, inlineParts, replyBlocks, shortDate } from '@/lib/financeAssistant'
import { cn } from '@/lib/utils'
import type { AssistantBlock } from '@/types/financeAssistant'
import { PlotView } from './PlotView'

/** La respuesta del asistente: texto y, solo si hacen falta, cifras, tablas, rankings, graficos... en orden. */
export function AnswerBlocks({ blocks }: { blocks: AssistantBlock[] }) {
  return (
    <div className="space-y-3">
      {blocks.map((block, i) => (
        <Block key={block.kind === 'text' ? `t${i}` : block.id} block={block} />
      ))}
    </div>
  )
}

function Block({ block }: { block: AssistantBlock }) {
  switch (block.kind) {
    case 'text':
      return <Prose markdown={block.markdown} />
    case 'plot':
      return <PlotView spec={block.spec} />
    case 'metrics':
      return <Metrics block={block} />
    case 'table':
      return <Table block={block} />
    case 'ranking':
      return <Ranking block={block} />
    case 'comparison':
      return <Comparison block={block} />
    case 'timeline':
      return <Timeline block={block} />
    case 'callout':
      return <Callout block={block} />
    case 'steps':
      return <Steps block={block} />
  }
}

function Inline({ text }: { text: string }) {
  return inlineParts(text).map((part, i) => (part.bold ? <strong key={i}>{part.text}</strong> : <span key={i}>{part.text}</span>))
}

/** El texto del asistente: parrafos, vinetas y negritas. */
function Prose({ markdown }: { markdown: string }) {
  return (
    <div className="max-w-[95%] space-y-2 rounded-2xl rounded-bl-md bg-muted px-4 py-3 leading-relaxed">
      {replyBlocks(markdown).map((part, i) => (
        <p key={i} className={cn(part.kind === 'bullet' && 'flex gap-2 pl-1')}>
          {part.kind === 'bullet' && <span aria-hidden="true">•</span>}
          <span>
            <Inline text={part.text} />
          </span>
        </p>
      ))}
    </div>
  )
}

/** Marco comun de los bloques visuales: lo visible es para los ojos; el resumen, para el lector de pantalla. */
function Frame({ block, children, className }: { block: AssistantBlock; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-2xl border bg-card p-4', className)}>
      <p className="sr-only">{blockSummary(block)}</p>
      <div aria-hidden="true">{children}</div>
    </section>
  )
}

function Metrics({ block }: { block: Extract<AssistantBlock, { kind: 'metrics' }> }) {
  return (
    <Frame block={block}>
      <dl className={cn('grid gap-4', block.items.length > 1 && 'grid-cols-2', block.items.length > 2 && 'sm:grid-cols-4')}>
        {block.items.map((item) => {
          const tone = deltaTone(item.delta, item.higherIsGood)
          return (
            <div key={item.label}>
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="font-display text-3xl tabular-nums">{formatValue(item.value, item.unit)}</dd>
              {item.delta !== undefined && (
                <dd className={cn('text-xs tabular-nums', tone === 'gain' ? 'text-gain' : tone === 'loss' ? 'text-loss' : 'text-muted-foreground')}>
                  {formatDelta(item.delta)}
                  {item.deltaLabel ? ` ${item.deltaLabel}` : ''}
                </dd>
              )}
            </div>
          )
        })}
      </dl>
    </Frame>
  )
}

function Table({ block }: { block: Extract<AssistantBlock, { kind: 'table' }> }) {
  // La tabla es una tabla de verdad: el lector de pantalla la recorre por celdas, sin resumen aparte.
  return (
    <section className="space-y-2 overflow-x-auto rounded-2xl border bg-card p-4">
      <table className="w-full text-sm">
        {block.caption && <caption className="caption-bottom pt-2 text-left text-xs text-muted-foreground">{block.caption}</caption>}
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            {block.columns.map((column) => (
              <th key={column.key} scope="col" className={cn('px-2 pb-2 font-medium', column.unit ? 'text-right' : 'text-left')}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, i) => (
            <tr key={i} className="border-b last:border-0">
              {block.columns.map((column) => (
                <td key={column.key} className={cn('px-2 py-2', column.unit && 'text-right tabular-nums')}>
                  {cell(row[column.key], column.unit)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function Ranking({ block }: { block: Extract<AssistantBlock, { kind: 'ranking' }> }) {
  const max = Math.max(...block.items.map((item) => Math.abs(item.value)), 0)
  return (
    <Frame block={block}>
      <ol className="space-y-2.5">
        {block.items.map((item, i) => (
          <li key={`${item.label}-${i}`} className="space-y-1">
            <div className="flex items-baseline gap-2 text-sm">
              <span className="w-5 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
              <span className="flex-1 truncate">{item.label}</span>
              <span className="font-medium tabular-nums">{formatValue(item.value, block.unit)}</span>
            </div>
            <div className="ml-7 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className={cn('h-full rounded-full', i === 0 ? 'bg-accent-ink' : 'bg-muted-foreground/60')} style={{ width: `${max > 0 ? (Math.abs(item.value) / max) * 100 : 0}%` }} />
            </div>
            {item.detail && <p className="ml-7 text-xs text-muted-foreground">{item.detail}</p>}
          </li>
        ))}
      </ol>
    </Frame>
  )
}

function Comparison({ block }: { block: Extract<AssistantBlock, { kind: 'comparison' }> }) {
  return (
    <Frame block={block} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        {[block.left, block.right].map((side, i) => (
          <div key={i} className="space-y-2 rounded-xl bg-muted p-3">
            <p className="truncate text-sm font-semibold">{side.title}</p>
            {side.items.map((item) => (
              <div key={item.label}>
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="text-lg font-medium tabular-nums">{formatValue(item.value, item.unit)}</p>
              </div>
            ))}
          </div>
        ))}
      </div>
      {block.verdict && <p className="text-sm">{block.verdict}</p>}
    </Frame>
  )
}

function Timeline({ block }: { block: Extract<AssistantBlock, { kind: 'timeline' }> }) {
  const dot = { gain: 'bg-gain', loss: 'bg-loss', neutral: 'bg-accent-ink' }
  return (
    <Frame block={block}>
      <ol>
        {block.items.map((item, i) => (
          <li key={`${item.date}-${i}`} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className={cn('mt-1.5 size-2.5 rounded-full', dot[item.tone])} />
              {i < block.items.length - 1 && <span className="w-px flex-1 bg-border" />}
            </div>
            <div className="pb-3">
              <p className="text-xs text-muted-foreground">{shortDate(item.date)}</p>
              <p className="text-sm font-medium">{item.title}</p>
              {item.detail && <p className="text-xs text-muted-foreground">{item.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
    </Frame>
  )
}

const CALLOUT: Record<'tip' | 'warning' | 'info' | 'success', { icon: LucideIcon; label: string; className: string }> = {
  tip: { icon: Lightbulb, label: 'Consejo', className: 'border-accent-ink/50 bg-accent/40 [&_svg]:text-accent-ink' },
  warning: { icon: TriangleAlert, label: 'Ojo', className: 'border-warning/50 bg-warning/10 [&_svg]:text-warning' },
  info: { icon: Info, label: 'Dato', className: 'border-border bg-muted [&_svg]:text-muted-foreground' },
  success: { icon: CircleCheck, label: 'Bien', className: 'border-gain/50 bg-gain/10 [&_svg]:text-gain' },
}

function Callout({ block }: { block: Extract<AssistantBlock, { kind: 'callout' }> }) {
  const { icon: Icon, label, className } = CALLOUT[block.tone]
  return (
    <aside className={cn('flex gap-3 rounded-2xl border p-4 text-sm leading-relaxed', className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>
        <span className="sr-only">{label}: </span>
        <Inline text={block.markdown} />
      </p>
    </aside>
  )
}

function Steps({ block }: { block: Extract<AssistantBlock, { kind: 'steps' }> }) {
  return (
    <section className="rounded-2xl border bg-card p-4">
      <ol className="space-y-3">
        {block.items.map((item, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-ink" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <p className="text-sm font-medium">{item.title}</p>
              {item.detail && <p className="text-sm text-muted-foreground">{item.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
