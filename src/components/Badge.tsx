/** Selo curto de estado (ex.: "Público", "Incompleto"). */
export function Badge({
  children,
  tone = 'neutral',
}: {
  children: string
  tone?: 'neutral' | 'warning'
}) {
  return (
    <span
      className={
        tone === 'warning'
          ? 'rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-900 dark:text-amber-100'
          : 'rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200'
      }
    >
      {children}
    </span>
  )
}
