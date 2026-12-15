import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { cardsApi, decksApi, type Deck, type DeckRequest } from '@/features/decks/api'

export const formatsKey = ['formats'] as const
export const myDecksKey = ['decks', 'mine'] as const
export const deckKey = (id: string) => ['decks', 'detail', id] as const
/** Prefixo das listas da comunidade (a chave completa leva os filtros). */
export const communityKey = ['community'] as const

/** Formatos e limites (GET /api/formats). Mudam só com deploy da API: busca uma vez por sessão do app. */
export function useFormats() {
  return useQuery({ queryKey: formatsKey, queryFn: decksApi.formats, staleTime: Infinity })
}

export function useMyDecks() {
  return useQuery({ queryKey: myDecksKey, queryFn: decksApi.mine })
}

export function useDeck(id: string) {
  return useQuery({ queryKey: deckKey(id), queryFn: () => decksApi.get(id) })
}

// Depois de gravar: o deck que a API devolveu já vai para o cache (a tela do deck abre sem buscar de novo)
// e as listas ficam velhas.
function deckSaved(client: QueryClient, deck: Deck) {
  client.setQueryData(deckKey(deck.id), deck)
  return Promise.all([
    client.invalidateQueries({ queryKey: myDecksKey }),
    client.invalidateQueries({ queryKey: communityKey }),
  ])
}

export function useCreateDeck() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: decksApi.create,
    onSuccess: (deck) => deckSaved(client, deck),
  })
}

export function useUpdateDeck(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: DeckRequest) => decksApi.update(id, body),
    onSuccess: (deck) => deckSaved(client, deck),
  })
}

export function useImportDeck() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: decksApi.import,
    onSuccess: (deck) => deckSaved(client, deck),
  })
}

/** Exclui o deck. Quem chama sai da tela do deck e depois chama `forgetDeck` (ver DeckPage). */
export function useDeleteDeck(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => decksApi.remove(id),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: myDecksKey }),
        client.invalidateQueries({ queryKey: communityKey }),
      ]),
  })
}

/** Tira do cache um deck excluído (só depois de sair da tela dele, senão ela buscaria de novo e daria 404). */
export function forgetDeck(client: QueryClient, id: string) {
  client.removeQueries({ queryKey: deckKey(id), exact: true })
}

/** Texto do deck no formato do MTG Arena, buscado quando a pessoa pede. */
export function useExportDeck(id: string) {
  return useMutation({ mutationFn: () => decksApi.export(id) })
}

/** Mínimo de letras para buscar cartas (com menos, a API devolve lista vazia). */
export const AUTOCOMPLETE_MIN_LENGTH = 2

/** Nomes de cartas para o autocomplete. `term` já vem com debounce (ver CardSearch). */
export function useCardAutocomplete(term: string) {
  return useQuery({
    queryKey: ['cards', 'autocomplete', term.toLowerCase()],
    queryFn: ({ signal }) => cardsApi.autocomplete(term, signal),
    enabled: term.length >= AUTOCOMPLETE_MIN_LENGTH,
    staleTime: 5 * 60_000,
    retry: false,
  })
}
