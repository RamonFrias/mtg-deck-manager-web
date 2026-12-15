import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Badge } from '@/components/Badge'
import { Button } from '@/components/Button'
import { ButtonLink } from '@/components/ButtonLink'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LoadError } from '@/components/LoadError'
import { ColorSymbols } from '@/features/decks/components/ColorSymbols'
import { DeckCards } from '@/features/decks/components/DeckCards'
import { DeckWarnings } from '@/features/decks/components/DeckIssues'
import { DeckNotFound } from '@/features/decks/components/DeckNotFound'
import { ExportDeck } from '@/features/decks/components/ExportDeck'
import { forgetDeck, useDeck, useDeleteDeck, useFormats } from '@/features/decks/queries'
import { countsText, formatName } from '@/features/decks/rules'
import { ApiError } from '@/lib/api'
import { errorMessage } from '@/lib/errors'

export function DeckPage() {
  const { id = '' } = useParams()
  const deck = useDeck(id)
  const formats = useFormats()
  const remove = useDeleteDeck(id)
  const client = useQueryClient()
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)

  if (deck.isPending) return <p role="status">Carregando o deck...</p>
  if (deck.isError) {
    if (deck.error instanceof ApiError && deck.error.status === 404) return <DeckNotFound />
    return <LoadError message={errorMessage(deck.error)} onRetry={() => void deck.refetch()} />
  }

  const data = deck.data
  const rules = formats.data?.find((format) => format.format === data.format)

  function onDelete() {
    remove.mutate(undefined, {
      onSuccess: async () => {
        // Sai da tela antes de tirar o deck do cache; senão ela buscaria de novo e mostraria o 404.
        await navigate('/decks', { replace: true })
        forgetDeck(client, id)
      },
    })
  }

  return (
    <article className="space-y-6">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold break-words">{data.name}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{formatName(formats.data, data.format)}</span>
          <ColorSymbols colors={data.colors} />
          <Badge>{data.isPublic ? 'Público' : 'Privado'}</Badge>
          {!data.isComplete && <Badge tone="warning">Incompleto</Badge>}
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-300">
          por <strong>{data.owner.userName}</strong> · {countsText(data, rules)}
        </p>
        {data.description && <p className="whitespace-pre-line">{data.description}</p>}
        {data.isOwner && (
          <div className="flex flex-wrap gap-3">
            <ButtonLink to={`/decks/${data.id}/editar`}>Editar</ButtonLink>
            <Button
              variant="secondary"
              onClick={() => {
                remove.reset()
                setConfirming(true)
              }}
            >
              Excluir
            </Button>
          </div>
        )}
        <ExportDeck deckId={data.id} deckName={data.name} />
      </header>

      <DeckWarnings warnings={data.warnings} />
      <DeckCards cards={data.cards} />

      {confirming && (
        <ConfirmDialog
          title={`Excluir o deck ${data.name}?`}
          description="O deck e todas as cartas dele serão apagados. Não dá para desfazer."
          confirmLabel="Excluir deck"
          pendingLabel="Excluindo..."
          pending={remove.isPending}
          error={remove.isError ? errorMessage(remove.error) : null}
          onConfirm={onDelete}
          onCancel={() => setConfirming(false)}
        />
      )}
    </article>
  )
}
