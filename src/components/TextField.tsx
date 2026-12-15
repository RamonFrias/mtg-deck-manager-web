import { useId, type ComponentPropsWithRef } from 'react'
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
  const hintId = hint ? `${inputId}-ajuda` : undefined
  const errorId = error ? `${inputId}-erro` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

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
        className={cn(
          'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base',
          'focus:border-blue-600 focus:ring-2 focus:ring-blue-600/30 focus:outline-none',
          'dark:border-slate-700 dark:bg-slate-900',
          error && 'border-red-600 dark:border-red-500',
          className,
        )}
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
