import { useId, type ComponentPropsWithRef } from 'react'
import { FIELD_CLASSES, FIELD_ERROR_CLASSES, describedByIds } from '@/components/fieldClasses'
import { cn } from '@/lib/utils'

interface TextFieldProps extends ComponentPropsWithRef<'input'> {
  label: string
  /** Texto de ajuda fixo embaixo do campo (ex.: as regras da senha). */
  hint?: string
  error?: string
}

/** Campo de texto com rótulo, ajuda e erro ligados ao input (aria-describedby e aria-invalid). */
export function TextField({ label, hint, error, id, className, ...props }: TextFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const { hintId, errorId, describedBy } = describedByIds(inputId, hint, error)

  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium">
        {label}
      </label>
      <input
        {...props}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(FIELD_CLASSES, error && FIELD_ERROR_CLASSES, className)}
      />
      {hint && (
        <p id={hintId} className="text-sm text-slate-600 dark:text-slate-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  )
}
