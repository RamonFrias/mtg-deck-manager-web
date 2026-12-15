import { ButtonLink } from '@/components/ButtonLink'
import { LoadError } from '@/components/LoadError'
import { DeckSummaryCard } from '@/features/decks/components/DeckSummaryCard'
import { useFormats, useMyDecks } from '@/features/decks/queries'
import { errorMessage } from '@/lib/errors'

export function MyDecksPage() {
  const decks = useMyDecks()
  const formats = useFormats()

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Meus decks</h1>
        <div className="flex flex-wrap gap-3">
          <ButtonLink to="/decks/novo">Novo deck</ButtonLink>
          <ButtonLink to="/decks/importar" variant="secondary">
            Importar
          </ButtonLink>
        </div>
      </div>

      {decks.isPending && <p role="status">Carregando seus decks...</p>}
      {decks.isError && (
        <LoadError message={errorMessage(decks.error)} onRetry={() => void decks.refetch()} />
      )}
      {decks.isSuccess &&
        (decks.data.length === 0 ? (
          <p className="text-slate-600 dark:text-slate-400">
            Você ainda não tem decks. Crie um ou importe a lista do MTG Arena.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {decks.data.map((deck) => (
              <li key={deck.id}>
                <DeckSummaryCard deck={deck} formats={formats.data} variant="mine" />
              </li>
            ))}
          </ul>
        ))}
    </section>
  )
}
