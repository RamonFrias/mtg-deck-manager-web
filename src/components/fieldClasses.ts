// Classes comuns dos campos de formulário (input, select, textarea), para todos terem o mesmo visual.
export const FIELD_CLASSES = [
  'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base',
  'focus:border-blue-600 focus:ring-2 focus:ring-blue-600/30 focus:outline-none',
  'dark:border-slate-700 dark:bg-slate-900',
]
export const FIELD_ERROR_CLASSES = 'border-red-600 dark:border-red-500'

/** Ids da ajuda e do erro de um campo, para o aria-describedby. */
export function describedByIds(inputId: string, hint?: string, error?: unknown) {
  const hintId = hint ? `${inputId}-ajuda` : undefined
  const errorId = error ? `${inputId}-erro` : undefined
  return { hintId, errorId, describedBy: [hintId, errorId].filter(Boolean).join(' ') || undefined }
}
