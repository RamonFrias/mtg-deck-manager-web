import { useId, type ComponentPropsWithRef } from 'react'
import { FIELD_CLASSES, FIELD_ERROR_CLASSES, describedByIds } from '@/components/fieldClasses'
import { cn } from '@/lib/utils'

interface SelectFieldProps extends ComponentPropsWithRef<'select'> {
  label: string
  hint?: string
  error?: string
}

/** Lista de opções com rótulo, ajuda e erro ligados ao select (aria-describedby e aria-invalid). */
export function SelectField({
  label,
  hint,
  error,
  id,
  className,
  children,
  ...props
}: SelectFieldProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const { hintId, errorId, describedBy } = describedByIds(selectId, hint, error)

  return (
    <div className="space-y-1">
      <label htmlFor={selectId} className="block text-sm font-medium">
        {label}
      </label>
      <select
        {...props}
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(FIELD_CLASSES, error && FIELD_ERROR_CLASSES, className)}
      >
        {children}
      </select>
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
