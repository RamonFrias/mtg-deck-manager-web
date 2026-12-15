import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { communityApi, type CommunityFilters } from '@/features/community/api'
import { communityKey } from '@/features/decks/queries'

/** Decks públicos com os filtros. Mantém a página anterior na tela enquanto a próxima chega. */
export function useCommunityDecks(filters: CommunityFilters) {
  return useQuery({
    queryKey: [...communityKey, filters],
    queryFn: ({ signal }) => communityApi.decks(filters, signal),
    placeholderData: keepPreviousData,
  })
}
