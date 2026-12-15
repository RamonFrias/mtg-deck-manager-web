import { useEffect, useRef } from 'react'
import type { DeckIssue, DeckRulesProblem } from '@/features/decks/api'

/** Avisos do deck (abaixo do mínimo, carta banida...). Não bloqueiam o salvamento. */
export function DeckWarnings({ warnings }: { warnings: readonly DeckIssue[] }) {
  if (warnings.length === 0) return null
  return (
    <section
      aria-label="Avisos"
      className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100"
    >
      <h2 className="font-semibold">Avisos</h2>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {warnings.map((warning, index) => (
          <li key={`${warning.code}-${index}`}>{warning.message}</li>
        ))}
      </ul>
    </section>
  )
}

/**
 * O 422 da API: o que impediu de salvar (passou de algum máximo do formato) e os avisos que vieram junto.
 * Recebe o foco quando aparece, para a pessoa saber por que não salvou.
 */
export function DeckRuleErrors({ problem }: { problem: DeckRulesProblem }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ref.current?.focus()
  }, [problem])

  return (
    <div className="space-y-3">
      <div
        ref={ref}
        role="alert"
        tabIndex={-1}
        className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 focus:outline-none dark:border-red-800 dark:bg-red-950 dark:text-red-200"
      >
        <p className="font-semibold">{problem.title}</p>
        {problem.ruleErrors.length > 0 && (
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {problem.ruleErrors.map((issue, index) => (
              <li key={`${issue.code}-${index}`}>{issue.message}</li>
            ))}
          </ul>
        )}
      </div>
      <DeckWarnings warnings={problem.warnings} />
    </div>
  )
}
