import { useId, type ComponentPropsWithRef } from 'react'
import { FIELD_CLASSES, FIELD_ERROR_CLASSES, describedByIds } from '@/components/fieldClasses'
import { cn } from '@/lib/utils'

interface TextAreaFieldProps extends ComponentPropsWithRef<'textarea'> {
  label: string
  hint?: string
  /** Uma mensagem, ou várias (uma por item, ex.: um erro por linha da lista colada). */
  error?: string | readonly string[]
}

/** Texto longo com rótulo, ajuda e erro ligados ao campo (aria-describedby e aria-invalid). */
export function TextAreaField({ label, hint, error, id, className, ...props }: TextAreaFieldProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const messages = typeof error === 'string' ? [error] : (error ?? [])
  const hasError = messages.length > 0
  const { hintId, errorId, describedBy } = describedByIds(fieldId, hint, hasError)

  return (
    <div className="space-y-1">
      <label htmlFor={fieldId} className="block text-sm font-medium">
        {label}
      </label>
      <textarea
        {...props}
        id={fieldId}
        aria-invalid={hasError ? true : undefined}
        aria-describedby={describedBy}
        className={cn(FIELD_CLASSES, hasError && FIELD_ERROR_CLASSES, className)}
      />
      {hint && (
        <p id={hintId} className="text-sm text-slate-600 dark:text-slate-400">
          {hint}
        </p>
      )}
      {hasError &&
        (messages.length === 1 ? (
          <p id={errorId} className="text-sm text-red-700 dark:text-red-400">
            {messages[0]}
          </p>
        ) : (
          <ul
            id={errorId}
            className="list-disc space-y-1 pl-5 text-sm text-red-700 dark:text-red-400"
          >
            {messages.map((message, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        ))}
    </div>
  )
}
