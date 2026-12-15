import { Link } from 'react-router'
import type { DeckSummary, FormatRules } from '@/features/decks/api'
import { ColorSymbols } from '@/features/decks/components/ColorSymbols'
import { Badge } from '@/components/Badge'
import { countsText, formatName } from '@/features/decks/rules'

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })

interface DeckSummaryCardProps {
  deck: DeckSummary
  formats: readonly FormatRules[] | undefined
  /** Na comunidade mostra o dono; em "Meus decks", se é público ou privado. */
  variant: 'mine' | 'community'
}

/** Um deck numa lista (meus decks, comunidade), com link para a tela dele. */
export function DeckSummaryCard({ deck, formats, variant }: DeckSummaryCardProps) {
  const rules = formats?.find((format) => format.format === deck.format)
  return (
    <article className="flex h-full flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-lg font-semibold break-words">
        <Link to={`/decks/${deck.id}`} className="text-blue-700 underline dark:text-blue-400">
          {deck.name}
        </Link>
      </h2>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>{formatName(formats, deck.format)}</span>
        <ColorSymbols colors={deck.colors} />
      </div>
      <p className="text-sm text-slate-700 dark:text-slate-300">{countsText(deck, rules)}</p>
      <div className="flex flex-wrap gap-2">
        {variant === 'mine' && <Badge>{deck.isPublic ? 'Público' : 'Privado'}</Badge>}
        {!deck.isComplete && <Badge tone="warning">Incompleto</Badge>}
      </div>
      <p className="mt-auto text-xs text-slate-600 dark:text-slate-400">
        {variant === 'community' && <>por {deck.owner.userName} · </>}
        atualizado em {dateFormat.format(new Date(deck.updatedAt))}
      </p>
    </article>
  )
}
