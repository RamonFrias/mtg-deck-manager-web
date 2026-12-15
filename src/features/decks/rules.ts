import type {
  ColorSymbol,
  DeckCardRequest,
  DeckCounts,
  DeckZone,
  FormatRules,
} from '@/features/decks/api'

// Checagens baratas para dar feedback enquanto a pessoa monta o deck. Os números vêm de /api/formats; quem
// decide é a API (ADR 0005 de lá): passar de um máximo responde 422 e o erro dela sempre é mostrado. Nada
// aqui bloqueia o salvamento, porque a API conhece exceções que o front não conhece (ex.: Relentless Rats).

export const ZONE_LABELS: Record<DeckZone, string> = {
  main: 'Deck',
  sideboard: 'Sideboard',
  commander: 'Comandante',
}

export const COLOR_NAMES: Record<ColorSymbol, string> = {
  W: 'Branco',
  U: 'Azul',
  B: 'Preto',
  R: 'Vermelho',
  G: 'Verde',
}

/** Terrenos básicos não têm limite de cópias em nenhum formato (ADR 0005 da API). */
const BASIC_LANDS = new Set(
  ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].flatMap((name) => [
    name.toLowerCase(),
    `snow-covered ${name.toLowerCase()}`,
  ]),
)
BASIC_LANDS.add('wastes')

/** O Commander tem 1 comandante (ADR 0009 da API). */
const COMMANDERS_PER_DECK = 1

/** Zonas que o formato aceita: Sideboard só se ele tem sideboard; Comandante só se ele tem comandante. */
export function allowedZones(rules: FormatRules | undefined): DeckZone[] {
  const zones: DeckZone[] = ['main']
  if (rules?.maxSideboard !== 0) zones.push('sideboard')
  if (rules?.hasCommander) zones.push('commander')
  return zones
}

/** Cartas por zona. Quantidade ainda vazia no campo (NaN) conta 0. */
export function countZones(cards: readonly Pick<DeckCardRequest, 'quantity' | 'zone'>[]) {
  const counts: Record<DeckZone, number> = { main: 0, sideboard: 0, commander: 0 }
  for (const card of cards) {
    if (Number.isFinite(card.quantity) && card.quantity > 0) counts[card.zone] += card.quantity
  }
  return counts
}

export interface ZoneCounter {
  zone: DeckZone
  label: string
  /** Ex.: "58/60 mín.", "16/15", "99/100". */
  value: string
  /** Passou de um máximo do formato (a API vai recusar com 422). */
  over: boolean
}

function mainValue(count: number, min: number | null, max: number | null) {
  if (min !== null && max !== null && min === max) return `${count}/${max}`
  if (max !== null) return `${count}/${max} máx.`
  if (min !== null) return `${count}/${min} mín.`
  return String(count)
}

/** Contadores por zona com o limite do formato. No Commander, o deck conta o comandante nas 100. */
export function zoneCounters(
  rules: FormatRules | undefined,
  counts: Record<DeckZone, number>,
): ZoneCounter[] {
  const hasCommander = rules?.hasCommander ?? false
  const main = counts.main + (hasCommander ? counts.commander : 0)
  const maxMain = rules?.maxMainDeck ?? null
  const counters: ZoneCounter[] = [
    {
      zone: 'main',
      label: ZONE_LABELS.main,
      value: mainValue(main, rules?.minMainDeck ?? null, maxMain),
      over: maxMain !== null && main > maxMain,
    },
  ]

  const maxSideboard = rules?.maxSideboard ?? null
  if (maxSideboard !== 0 || counts.sideboard > 0) {
    counters.push({
      zone: 'sideboard',
      label: ZONE_LABELS.sideboard,
      value:
        maxSideboard === null ? String(counts.sideboard) : `${counts.sideboard}/${maxSideboard}`,
      over: maxSideboard !== null && counts.sideboard > maxSideboard,
    })
  }

  if (hasCommander || counts.commander > 0) {
    counters.push({
      zone: 'commander',
      label: ZONE_LABELS.commander,
      value: hasCommander ? `${counts.commander}/${COMMANDERS_PER_DECK}` : String(counts.commander),
      over: hasCommander ? counts.commander > COMMANDERS_PER_DECK : counts.commander > 0,
    })
  }
  return counters
}

/**
 * Cartas que passam do limite de cópias do formato, somando todas as zonas (chave: nome em minúsculas).
 * Terrenos básicos não contam.
 */
export function copyProblems(
  rules: FormatRules | undefined,
  cards: readonly Pick<DeckCardRequest, 'name' | 'quantity'>[],
): Map<string, string> {
  const problems = new Map<string, string>()
  const maxCopies = rules?.maxCopies ?? null
  if (!rules || maxCopies === null) return problems

  const copies = new Map<string, { name: string; total: number }>()
  for (const card of cards) {
    const key = card.name.trim().toLowerCase()
    if (!key || BASIC_LANDS.has(key) || !Number.isFinite(card.quantity)) continue
    const entry = copies.get(key) ?? { name: card.name.trim(), total: 0 }
    entry.total += card.quantity
    copies.set(key, entry)
  }

  for (const [key, { name, total }] of copies) {
    if (total <= maxCopies) continue
    problems.set(
      key,
      rules.singleton
        ? `${name}: o ${rules.name} só aceita 1 cópia de cada carta (exceto terrenos básicos); tem ${total}.`
        : `${name}: no máximo ${maxCopies} cópias; tem ${total}.`,
    )
  }
  return problems
}

/**
 * Dica do limite de cópias do formato para quem vai adicionar carta (ex.: "Até 4 cópias; terrenos básicos
 * sem limite."). Sem formato escolhido, null.
 */
export function copyLimitHint(rules: FormatRules | undefined): string | null {
  if (!rules) return null
  const maxCopies = rules.maxCopies
  if (maxCopies === null) return 'Sem limite de cópias.'
  if (rules.singleton) return '1 cópia por carta; terrenos básicos sem limite.'
  const copies = maxCopies === 1 ? '1 cópia' : `${maxCopies} cópias`
  return `Até ${copies}; terrenos básicos sem limite.`
}

/** Nome do formato para mostrar ("Limitado (Draft/Sealed)"); sem a lista de formatos, o valor da API. */
export function formatName(formats: readonly FormatRules[] | undefined, format: string) {
  return formats?.find((rules) => rules.format === format)?.name ?? format
}

/** Contagens do deck: sideboard só se tiver carta, comandante só se o formato tiver. */
export function countsText(deck: { counts: DeckCounts }, rules: FormatRules | undefined) {
  const parts = [`${ZONE_LABELS.main} ${deck.counts.main + deck.counts.commander}`]
  if (deck.counts.sideboard > 0) parts.push(`${ZONE_LABELS.sideboard} ${deck.counts.sideboard}`)
  if (rules?.hasCommander || deck.counts.commander > 0) {
    parts.push(`${ZONE_LABELS.commander} ${deck.counts.commander}`)
  }
  return parts.join(' · ')
}
