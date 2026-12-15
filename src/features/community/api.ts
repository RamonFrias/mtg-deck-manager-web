import type { DeckFormat, DeckSummary } from '@/features/decks/api'
import { api, queryString } from '@/lib/api'

// Contrato de /api/community (CommunityEndpoints da API, ADR 0009 de lá): decks públicos, sem login.

export interface Page<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
}

/** Filtros como a API recebe. `colors`: símbolos que o deck precisa ter (ex.: "UR") ou "C" para incolores. */
export interface CommunityFilters {
  format?: DeckFormat
  colors?: string
  q?: string
  owner?: string
  page?: number
}

export const communityApi = {
  decks: (filters: CommunityFilters, signal?: AbortSignal) =>
    api.get<Page<DeckSummary>>(`/community/decks${queryString({ ...filters })}`, { signal }),
}
