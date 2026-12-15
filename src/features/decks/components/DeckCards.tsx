import { DECK_ZONES, type DeckCard } from '@/features/decks/api'
import { ZONE_LABELS } from '@/features/decks/rules'

/** As cartas do deck por zona (Comandante, Deck, Sideboard), com imagem e custo de mana. */
export function DeckCards({ cards }: { cards: readonly DeckCard[] }) {
  const zones = DECK_ZONES.map((zone) => ({
    zone,
    cards: cards.filter((card) => card.zone === zone),
  })).filter((group) => group.cards.length > 0)

  if (zones.length === 0) {
    return <p className="text-slate-600 dark:text-slate-400">Este deck ainda não tem cartas.</p>
  }

  return (
    <div className="space-y-8">
      {zones.map((group) => {
        const total = group.cards.reduce((sum, card) => sum + card.quantity, 0)
        return (
          <section key={group.zone} aria-labelledby={`zona-${group.zone}`} className="space-y-3">
            <h2 id={`zona-${group.zone}`} className="text-xl font-semibold">
              {ZONE_LABELS[group.zone]} ({total})
            </h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {group.cards.map((card) => (
                <li key={`${card.zone}-${card.name}`} className="space-y-1 text-sm">
                  {card.imageUrl ? (
                    <img
                      src={card.imageUrl}
                      alt={card.name}
                      loading="lazy"
                      decoding="async"
                      width={244}
                      height={340}
                      className="h-auto w-full rounded-lg"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex aspect-[244/340] items-center justify-center rounded-lg border border-dashed border-slate-300 p-2 text-center text-slate-500 dark:border-slate-700"
                    >
                      Sem imagem
                    </div>
                  )}
                  <p>
                    <span className="font-semibold">{card.quantity}×</span> {card.name}
                  </p>
                  {card.manaCost && (
                    <p className="font-mono text-xs text-slate-600 dark:text-slate-400">
                      <span className="sr-only">Custo de mana: </span>
                      {card.manaCost}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
