import { useNavigate } from 'react-router'
import { LoadError } from '@/components/LoadError'
import { DeckEditor } from '@/features/decks/components/DeckEditor'
import { EMPTY_DECK } from '@/features/decks/schemas'
import { useCreateDeck, useFormats } from '@/features/decks/queries'
import { errorMessage } from '@/lib/errors'

export function NewDeckPage() {
  const formats = useFormats()
  const create = useCreateDeck()
  const navigate = useNavigate()

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold">Novo deck</h1>
      {formats.isPending && <p role="status">Carregando os formatos...</p>}
      {formats.isError && (
        <LoadError message={errorMessage(formats.error)} onRetry={() => void formats.refetch()} />
      )}
      {formats.isSuccess && (
        <DeckEditor
          formats={formats.data}
          defaultValues={EMPTY_DECK}
          submitLabel="Criar deck"
          pendingLabel="Criando..."
          cancelTo="/decks"
          onSubmit={create.mutateAsync}
          onSaved={(deck) => navigate(`/decks/${deck.id}`)}
        />
      )}
    </section>
  )
}
