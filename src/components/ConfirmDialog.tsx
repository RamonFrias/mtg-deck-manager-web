import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/Button'

interface ConfirmDialogProps {
  title: string
  description: string
  confirmLabel: string
  /** Texto do botão de confirmar enquanto a ação roda. */
  pendingLabel?: string
  pending?: boolean
  /** Erro da ação, mostrado dentro do diálogo. */
  error?: string | null
  onConfirm: () => void
  onCancel: () => void
}

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Confirmação de ação destrutiva (ex.: excluir deck). Abre com o foco no Cancelar, prende o Tab dentro do
 * diálogo, fecha com Esc e devolve o foco para quem abriu. Só existe no DOM enquanto está aberto.
 */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  pendingLabel,
  pending = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    cancelRef.current?.focus()
    return () => opener?.focus()
  }, [])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (!pending) onCancel()
      return
    }
    if (event.key !== 'Tab' || !dialogRef.current) return
    const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={onKeyDown}
        className="w-full max-w-md space-y-4 rounded-lg bg-white p-6 shadow-xl dark:bg-slate-900"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <p id={descriptionId} className="text-sm text-slate-700 dark:text-slate-300">
          {description}
        </p>
        {error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        {/* aria-disabled (e não disabled) enquanto a ação roda: botão desabilitado perde o foco, que iria
            para o body e sairia do diálogo (o Tab e o Esc deixariam de ficar presos aqui). */}
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            ref={cancelRef}
            variant="secondary"
            aria-disabled={pending || undefined}
            onClick={() => !pending && onCancel()}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
          >
            Cancelar
          </Button>
          <Button
            aria-disabled={pending || undefined}
            onClick={() => !pending && onConfirm()}
            className="bg-red-700 hover:bg-red-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:bg-red-700"
          >
            {pending ? (pendingLabel ?? confirmLabel) : confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
