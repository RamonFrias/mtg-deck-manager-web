import { Link, useNavigate, useParams } from 'react-router'
import { LoadError } from '@/components/LoadError'
import { DeckEditor } from '@/features/decks/components/DeckEditor'
import { deckToForm } from '@/features/decks/schemas'
import { DeckNotFound } from '@/features/decks/components/DeckNotFound'
import { useDeck, useFormats, useUpdateDeck } from '@/features/decks/queries'
import { ApiError } from '@/lib/api'
import { errorMessage } from '@/lib/errors'

export function EditDeckPage() {
  const { id = '' } = useParams()
  const deck = useDeck(id)
  const formats = useFormats()
  const update = useUpdateDeck(id)
  const navigate = useNavigate()

  if (deck.isError && deck.error instanceof ApiError && deck.error.status === 404) {
    return <DeckNotFound />
  }

  const failed = deck.isError ? deck : formats.isError ? formats : null
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">
        {deck.data ? `Editar ${deck.data.name}` : 'Editar deck'}
      </h1>
      {(deck.isPending || formats.isPending) && !failed && (
        <p role="status">Carregando o deck...</p>
      )}
      {failed && (
        <LoadError message={errorMessage(failed.error)} onRetry={() => void failed.refetch()} />
      )}
      {deck.isSuccess && !deck.data.isOwner && (
        <p role="alert">
          Só o dono pode editar este deck.{' '}
          <Link to={`/decks/${id}`} className="text-blue-700 underline dark:text-blue-400">
            Voltar para o deck
          </Link>
        </p>
      )}
      {deck.isSuccess && deck.data.isOwner && formats.isSuccess && (
        <DeckEditor
          key={deck.data.id}
          formats={formats.data}
          defaultValues={deckToForm(deck.data)}
          submitLabel="Salvar alterações"
          pendingLabel="Salvando..."
          cancelTo={`/decks/${id}`}
          onSubmit={update.mutateAsync}
          onSaved={(saved) => navigate(`/decks/${saved.id}`)}
        />
      )}
    </section>
  )
}
