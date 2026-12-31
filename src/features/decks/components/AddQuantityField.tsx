import { useId, type Ref } from 'react'
import { FIELD_CLASSES, FIELD_ERROR_CLASSES, describedByIds } from '@/components/fieldClasses'
import { MAX_QUANTITY } from '@/features/decks/schemas'
import { cn } from '@/lib/utils'

interface AddQuantityFieldProps {
  /** Texto do campo (string, para a pessoa poder apagar e digitar outro número). */
  value: string
  onChange: (value: string) => void
  /** Enter no campo. Ele nunca envia o formulário do deck. */
  onEnter: () => void
  /** Limite de cópias do formato, mostrado ao lado do campo (`copyLimitHint`). */
  hint: string | null
  error?: string
  ref?: Ref<HTMLInputElement>
}

/** Quantas cópias entram ao escolher a próxima carta na busca. */
export function AddQuantityField({
  value,
  onChange,
  onEnter,
  hint,
  error,
  ref,
}: AddQuantityFieldProps) {
  const inputId = useId()
  const { hintId, errorId, describedBy } = describedByIds(inputId, hint ?? undefined, error)

  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium">
        Quantidade
      </label>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <input
          ref={ref}
          id={inputId}
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_QUANTITY}
          step={1}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            onEnter()
          }}
          className={cn(FIELD_CLASSES, 'w-24', error && FIELD_ERROR_CLASSES)}
        />
        {hint && (
          <p id={hintId} className="text-sm text-slate-600 dark:text-slate-400">
            {hint}
          </p>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}
