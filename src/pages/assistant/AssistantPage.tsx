import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowUp, RotateCcw, Sparkles } from 'lucide-react'
import { toApiError, userMessage } from '@/api/errors'
import { AnswerBlocks } from '@/components/financeAssistant/AnswerBlocks'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useApiQuery } from '@/hooks/useApiQuery'
import { SUGGESTED_QUESTIONS, assistantErrorMessage, turnsToSend } from '@/lib/financeAssistant'
import { financeAssistantService } from '@/services/financeAssistantService'
import type { AssistantBlock, ChatTurn } from '@/types/financeAssistant'

/** content es el texto plano (va al historial); blocks, lo que se dibuja. */
type Message = ChatTurn & { blocks?: AssistantBlock[] }

const MAX_QUESTION = 1000

/**
 * Preguntale a Cash-Out: un chat con el asistente de finanzas. Responde con
 * tus datos y graficos, pero no puede cambiar nada. La conversacion vive solo
 * en esta pagina: el servidor no guarda chats.
 */
export default function AssistantPage() {
  const status = useApiQuery(['finance-assistant-status'], (signal) => financeAssistantService.status(signal))
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [remaining, setRemaining] = useState<number | null>(null)
  const end = useRef<HTMLDivElement>(null)

  const available = status.data?.available ?? false
  const left = remaining ?? status.data?.remaining ?? 0
  const canAsk = available && left > 0 && !pending

  // Cada mensaje nuevo (y el "revisando") queda a la vista.
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    end.current?.scrollIntoView?.({ behavior: reduced ? 'auto' : 'smooth', block: 'end' })
  }, [messages.length, pending])

  const ask = async (text: string) => {
    const question = text.trim().slice(0, MAX_QUESTION)
    if (!question || !canAsk) return
    const history = messages.map(({ role, content }) => ({ role, content }))
    setMessages((current) => [...current, { role: 'user', content: question }])
    setDraft('')
    setError(null)
    setPending(true)
    try {
      const answer = await financeAssistantService.chat(turnsToSend(history, question))
      setMessages((current) => [...current, { role: 'assistant', content: answer.reply, blocks: answer.blocks }])
      setRemaining(answer.remaining)
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.status === 429) setRemaining(0)
      setError(assistantErrorMessage(apiError, userMessage(apiError)))
      // La pregunta vuelve al campo para reintentar sin escribirla de nuevo.
      setMessages((current) => current.slice(0, -1))
      setDraft(question)
    } finally {
      setPending(false)
    }
  }

  // Cada pregunta reenvia la conversacion: empezar de nuevo cambia de tema y cuesta menos.
  const restart = () => {
    setMessages([])
    setError(null)
    setDraft('')
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void ask(draft)
  }
  // Enter envia; Shift+Enter hace un salto de linea.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void ask(draft)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <PageHeader
        title="Pregúntale a Cash-Out"
        description="Responde con tus datos y te arma gráficos. No puede registrar ni borrar nada."
        actions={
          messages.length > 0 && !pending ? (
            <Button variant="outline" size="sm" onClick={restart}>
              <RotateCcw aria-hidden="true" />
              Nueva conversación
            </Button>
          ) : undefined
        }
      />

      {status.error && !status.data ? (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            {userMessage(status.error)}
            <Button variant="outline" size="sm" onClick={status.reload}>
              Reintentar
            </Button>
          </AlertDescription>
        </Alert>
      ) : !status.data ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : !available ? (
        <Alert>
          <Sparkles aria-hidden="true" />
          <AlertDescription>El asistente todavía no está activo en este servidor. Mientras tanto puedes ver tus datos en Resumen y Movimientos.</AlertDescription>
        </Alert>
      ) : (
        <section aria-label="Conversación" className="space-y-4">
          {messages.length === 0 && (
            <div className="space-y-3">
              <p className="flex items-center gap-2 text-sm font-medium">
                <Sparkles className="size-4 text-accent-ink" aria-hidden="true" />
                Prueba con una de estas
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {SUGGESTED_QUESTIONS.map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={!canAsk}
                    onClick={() => void ask(question)}
                    className="rounded-xl border bg-card px-4 py-3 text-left text-sm transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((message, i) => (
            <Bubble key={i} message={message} />
          ))}
          {pending && (
            <p role="status" className="flex w-fit items-center gap-2 rounded-2xl bg-muted px-4 py-2.5 text-sm text-muted-foreground">
              <Sparkles className="size-3.5 motion-safe:animate-pulse" aria-hidden="true" />
              Revisando tus datos…
            </p>
          )}
        </section>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {/* Solo la respuesta nueva se anuncia; la conversacion entera (con graficos) no se relee. */}
      <p aria-live="polite" className="sr-only">
        {messages.at(-1)?.role === 'assistant' ? messages.at(-1)?.content : ''}
      </p>

      {available && (
        <form onSubmit={submit} className="sticky bottom-20 space-y-1.5 rounded-2xl border bg-card p-2 shadow-sm md:bottom-4">
          <div className="flex items-end gap-2">
            <label htmlFor="pregunta" className="sr-only">
              Tu pregunta
            </label>
            <Textarea
              id="pregunta"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              disabled={left <= 0}
              maxLength={MAX_QUESTION}
              rows={1}
              placeholder={left > 0 ? 'Escribe tu pregunta…' : 'Ya no te quedan preguntas hoy'}
              className="max-h-40 min-h-11 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
            />
            <Button type="submit" size="icon" aria-label="Enviar pregunta" disabled={!canAsk || !draft.trim()} className="size-11 shrink-0 rounded-xl">
              <ArrowUp aria-hidden="true" />
            </Button>
          </div>
          <p className="flex justify-between gap-3 px-2 text-xs text-muted-foreground">
            <span>{left === 1 ? 'Te queda 1 pregunta hoy' : `Te quedan ${left} preguntas hoy`}</span>
            <span className="hidden md:inline">Enter envía · Shift+Enter, nueva línea</span>
          </p>
        </form>
      )}
      {/* Despues del formulario fijo: al bajar hasta aqui, la respuesta no queda tapada por el. */}
      <div ref={end} />
    </div>
  )
}

function Bubble({ message }: { message: Message }) {
  if (message.role === 'user') {
    return (
      <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 whitespace-pre-wrap text-primary-foreground">
        {message.content}
      </p>
    )
  }
  return <AnswerBlocks blocks={message.blocks ?? [{ kind: 'text', markdown: message.content }]} />
}
