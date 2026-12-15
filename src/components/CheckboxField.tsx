import { useId, type ComponentPropsWithRef } from 'react'

interface CheckboxFieldProps extends Omit<ComponentPropsWithRef<'input'>, 'type'> {
  label: string
  hint?: string
}

/** Caixa de marcar com rótulo clicável e ajuda ligada por aria-describedby. */
export function CheckboxField({ label, hint, id, ...props }: CheckboxFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = hint ? `${inputId}-ajuda` : undefined

  return (
    <div className="flex items-start gap-2">
      <input
        {...props}
        id={inputId}
        type="checkbox"
        aria-describedby={hintId}
        className="mt-1 size-4 rounded border-slate-300 accent-blue-700 dark:border-slate-700"
      />
      <div>
        <label htmlFor={inputId} className="text-sm font-medium">
          {label}
        </label>
        {hint && (
          <p id={hintId} className="text-sm text-slate-600 dark:text-slate-400">
            {hint}
          </p>
        )}
      </div>
    </div>
  )
}
