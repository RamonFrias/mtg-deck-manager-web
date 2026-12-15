import { useNavigate } from 'react-router'
import { LoadError } from '@/components/LoadError'
import { ImportDeckForm } from '@/features/decks/components/ImportDeckForm'
import { useFormats } from '@/features/decks/queries'
import { errorMessage } from '@/lib/errors'

export function ImportDeckPage() {
  const formats = useFormats()
  const navigate = useNavigate()

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Importar deck</h1>
      {formats.isPending && <p role="status">Carregando os formatos...</p>}
      {formats.isError && (
        <LoadError message={errorMessage(formats.error)} onRetry={() => void formats.refetch()} />
      )}
      {formats.isSuccess && (
        <ImportDeckForm
          formats={formats.data}
          onImported={(deck) => navigate(`/decks/${deck.id}`)}
        />
      )}
    </section>
  )
}
