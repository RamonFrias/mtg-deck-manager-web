import type { CommunityFilters } from '@/features/community/api'
import {
  COLOR_SYMBOLS,
  DECK_FORMATS,
  type ColorSymbol,
  type DeckFormat,
} from '@/features/decks/api'

// Os filtros da comunidade ficam na URL (/comunidade?formato=commander&cores=UR&busca=goblin&dono=jace&pagina=2):
// dá para voltar, recarregar e mandar o link. Aqui a URL vira os filtros da API e vice-versa.

export const FILTER_PARAMS = {
  format: 'formato',
  colors: 'cores',
  q: 'busca',
  owner: 'dono',
  page: 'pagina',
} as const

/** Só incolores (o "C" da API). */
export const COLORLESS = 'C'

export interface CommunityQuery extends CommunityFilters {
  page: number
}

function isFormat(value: string | null): value is DeckFormat {
  return value !== null && (DECK_FORMATS as readonly string[]).includes(value)
}

/** Símbolos na ordem WUBRG, sem repetir; "C" sozinho = só incolores. Resto é ignorado. */
export function normalizeColors(value: string | null | undefined): string | undefined {
  const text = (value ?? '').toUpperCase()
  if (text === COLORLESS) return COLORLESS
  const symbols = COLOR_SYMBOLS.filter((symbol) => text.includes(symbol))
  return symbols.length > 0 ? symbols.join('') : undefined
}

export function selectedColors(colors: string | undefined): ColorSymbol[] {
  return colors === COLORLESS ? [] : COLOR_SYMBOLS.filter((symbol) => colors?.includes(symbol))
}

function text(value: string | null) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

export function filtersFromParams(params: URLSearchParams): CommunityQuery {
  const format = params.get(FILTER_PARAMS.format)
  const page = Number(params.get(FILTER_PARAMS.page))
  return {
    format: isFormat(format) ? format : undefined,
    colors: normalizeColors(params.get(FILTER_PARAMS.colors)),
    q: text(params.get(FILTER_PARAMS.q)),
    owner: text(params.get(FILTER_PARAMS.owner)),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  }
}

export function paramsFromFilters(filters: CommunityQuery): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.format) params.set(FILTER_PARAMS.format, filters.format)
  if (filters.colors) params.set(FILTER_PARAMS.colors, filters.colors)
  if (filters.q) params.set(FILTER_PARAMS.q, filters.q)
  if (filters.owner) params.set(FILTER_PARAMS.owner, filters.owner)
  if (filters.page > 1) params.set(FILTER_PARAMS.page, String(filters.page))
  return params
}

export function hasFilters(filters: CommunityQuery) {
  return Boolean(filters.format || filters.colors || filters.q || filters.owner)
}
