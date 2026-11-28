import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Un grupo de botones del perfil ("Seguridad"): el titulo y, debajo, las filas. */
export function ProfileMenuGroup({ id, title, danger, children }: { id: string; title: string; danger?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-2xl border bg-muted/40 p-1.5">
      <h2 id={id} className={cn('px-3.5 pt-2 pb-2.5 font-medium', danger && 'text-destructive')}>
        {title}
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">{children}</ul>
    </section>
  )
}

export interface MenuStatus {
  label: string
  /** true: activo o conectado (verde); false: falta hacer algo. */
  on: boolean
}

interface ProfileMenuLinkProps {
  to: string
  icon: LucideIcon
  label: string
  description: ReactNode
  status?: MenuStatus
  danger?: boolean
}

/** Una fila que abre su apartado: icono, nombre, una linea de que es y, si aplica, su estado. */
export function ProfileMenuLink({ to, icon: Icon, label, description, status, danger }: ProfileMenuLinkProps) {
  return (
    <li>
      <Link
        to={to}
        className="group flex min-h-16 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg',
            danger ? 'bg-destructive/10 text-destructive' : 'bg-muted text-foreground/70',
          )}
        >
          <Icon className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block text-sm font-medium', danger && 'text-destructive')}>{label}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
        </span>
        {status && (
          <span
            className={cn(
              'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium',
              status.on ? 'bg-success/12 text-success' : 'border text-muted-foreground',
            )}
          >
            {status.label}
          </span>
        )}
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
        />
      </Link>
    </li>
  )
}
