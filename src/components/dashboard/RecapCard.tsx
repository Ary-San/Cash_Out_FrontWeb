import { Link } from 'react-router'
import { ChevronRight, Sparkles } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

/** Acceso a "Tu mes en Cash-Out" desde el Resumen. */
export function RecapCard() {
  return (
    <Card className="transition-colors hover:bg-muted/40">
      <CardContent>
        <Link to="/tu-mes" className="flex items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex size-10 items-center justify-center rounded-xl bg-accent" aria-hidden="true">
            <Sparkles className="size-5 text-accent-ink" />
          </span>
          <span className="flex-1">
            <span className="block font-medium">Tu mes en Cash-Out</span>
            <span className="text-sm text-muted-foreground">Tus cifras y un resumen escrito para ti, con un consejo.</span>
          </span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  )
}
