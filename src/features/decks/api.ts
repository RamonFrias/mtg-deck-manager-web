import { ApiError, api, queryString } from '@/lib/api'

// Contrato de /api/formats, /api/decks e /api/cards (DeckEndpoints e CardEndpoints da API, ADRs 0005, 0009 e
// 0012 de lá). Enums vão no JSON em camelCase e as cores como símbolos do Magic.

export const DECK_FORMATS = [
  'standard',
  'pioneer',
  'modern',
  'legacy',
  'vintage',
  'pauper',
  'commander',
  'limited',
  'casual',
] as const
export type DeckFormat = (typeof DECK_FORMATS)[number]

export const DECK_ZONES = ['commander', 'main', 'sideboard'] as const
export type DeckZone = (typeof DECK_ZONES)[number]

/** Cores na ordem do Magic (WUBRG). Deck sem cor = incolor. */
export const COLOR_SYMBOLS = ['W', 'U', 'B', 'R', 'G'] as const
export type ColorSymbol = (typeof COLOR_SYMBOLS)[number]

/** Limites de um formato (null = sem limite; maxSideboard 0 = o formato não tem sideboard). */
export interface FormatRules {
  format: DeckFormat
  name: string
  minMainDeck: number | null
  maxMainDeck: number | null
  maxSideboard: number | null
  maxCopies: number | null
  singleton: boolean
  hasCommander: boolean
}

export interface DeckCardRequest {
  name: string
  quantity: number
  zone: DeckZone
}

export interface DeckRequest {
  name: string
  description: string | null
  format: DeckFormat
  isPublic: boolean
  cards: DeckCardRequest[]
}

export interface ImportDeckRequest {
  /** Sem nome, a API usa o "Name" da seção About ou "Deck importado". */
  name: string | null
  format: DeckFormat
  isPublic: boolean
  text: string
}

export interface Owner {
  id: string
  userName: string
}

export interface DeckCounts {
  main: number
  sideboard: number
  commander: number
}

export interface DeckCard {
  name: string
  quantity: number
  zone: DeckZone
  scryfallId: string | null
  manaCost: string | null
  typeLine: string | null
  cmc: number | null
  imageUrl: string | null
}

/** Erro de regra (422) ou aviso. `code` é estável (ex.: "sideboard_over_max", "below_min"). */
export interface DeckIssue {
  code: string
  message: string
  cardName: string | null
}

export interface Deck {
  id: string
  name: string
  description: string | null
  format: DeckFormat
  isPublic: boolean
  colors: ColorSymbol[]
  owner: Owner
  isOwner: boolean
  counts: DeckCounts
  isComplete: boolean
  cards: DeckCard[]
  warnings: DeckIssue[]
  createdAt: string
  updatedAt: string
}

export interface DeckSummary {
  id: string
  name: string
  format: DeckFormat
  isPublic: boolean
  colors: ColorSymbol[]
  owner: Owner
  counts: DeckCounts
  isComplete: boolean
  updatedAt: string
}

/** O 422 de deck: o que bloqueou o salvamento e os avisos que vieram junto. */
export interface DeckRulesProblem {
  title: string
  ruleErrors: DeckIssue[]
  warnings: DeckIssue[]
}

function isIssue(value: unknown): value is DeckIssue {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { message?: unknown }).message === 'string'
  )
}

function issues(value: unknown): DeckIssue[] {
  return Array.isArray(value) ? value.filter(isIssue) : []
}

/** Lê `ruleErrors` e `warnings` do 422; null para qualquer outro erro. */
export function deckRulesProblem(error: unknown): DeckRulesProblem | null {
  if (!(error instanceof ApiError) || error.status !== 422 || !error.problem) return null
  return {
    title: error.problem.title ?? 'O deck não respeita as regras do formato.',
    ruleErrors: issues(error.problem.ruleErrors),
    warnings: issues(error.problem.warnings),
  }
}

const deckPath = (id: string) => `/decks/${encodeURIComponent(id)}`

export const decksApi = {
  formats: () => api.get<FormatRules[]>('/formats'),
  mine: () => api.get<DeckSummary[]>('/decks'),
  get: (id: string) => api.get<Deck>(deckPath(id)),
  create: (body: DeckRequest) => api.post<Deck>('/decks', body),
  update: (id: string, body: DeckRequest) => api.put<Deck>(deckPath(id), body),
  remove: (id: string) => api.delete(deckPath(id)),
  import: (body: ImportDeckRequest) => api.post<Deck>('/decks/import', body),
  /** Lista no formato do MTG Arena, em texto. */
  export: (id: string) => api.getText(`${deckPath(id)}/export`),
}

export const cardsApi = {
  /** Até 20 nomes; com menos de 2 letras a API devolve [] sem consultar a Scryfall. */
  autocomplete: (q: string, signal?: AbortSignal) =>
    api.get<string[]>(`/cards/autocomplete${queryString({ q })}`, { signal }),
}
