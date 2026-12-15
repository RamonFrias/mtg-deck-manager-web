import { Link, useSearchParams } from 'react-router'
import { LoadError } from '@/components/LoadError'
import { CommunityFiltersForm } from '@/features/community/components/CommunityFiltersForm'
import {
  filtersFromParams,
  hasFilters,
  paramsFromFilters,
  type CommunityQuery,
} from '@/features/community/filters'
import { useCommunityDecks } from '@/features/community/queries'
import { DeckSummaryCard } from '@/features/decks/components/DeckSummaryCard'
import { useFormats } from '@/features/decks/queries'
import { ApiError } from '@/lib/api'
import { errorMessage } from '@/lib/errors'

function pageLink(filters: CommunityQuery, page: number) {
  const search = paramsFromFilters({ ...filters, page }).toString()
  return { search: search ? `?${search}` : '' }
}

function filterErrors(error: unknown) {
  return error instanceof ApiError && error.status === 400
    ? Object.values(error.problem?.errors ?? {}).flat()
    : []
}

export function CommunityPage() {
  const [params, setParams] = useSearchParams()
  const filters = filtersFromParams(params)
  const decks = useCommunityDecks(filters)
  const formats = useFormats()

  function changeFilters(change: Partial<Omit<CommunityQuery, 'page'>>) {
    // Filtro novo volta para a página 1.
    setParams(paramsFromFilters({ ...filters, ...change, page: 1 }))
  }

  const data = decks.data
  const totalPages = data ? Math.max(1, Math.ceil(data.totalCount / data.pageSize)) : 1

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Comunidade</h1>
        <p className="text-slate-600 dark:text-slate-400">
          Decks públicos de outros jogadores, dos mais recentes para os mais antigos.
        </p>
      </div>

      <CommunityFiltersForm filters={filters} formats={formats.data} onChange={changeFilters} />
      {hasFilters(filters) && (
        <Link
          to="/comunidade"
          className="inline-block text-sm text-blue-700 underline dark:text-blue-400"
        >
          Limpar filtros
        </Link>
      )}

      {decks.isPending && <p role="status">Carregando os decks...</p>}
      {decks.isError && (
        <div className="space-y-2">
          <LoadError message={errorMessage(decks.error)} onRetry={() => void decks.refetch()} />
          {filterErrors(decks.error).map((message) => (
            <p key={message} className="text-sm text-red-700 dark:text-red-400">
              {message}
            </p>
          ))}
        </div>
      )}
      {data && !decks.isError && (
        <div className="space-y-4" aria-busy={decks.isFetching}>
          <p role="status" className="text-sm text-slate-700 dark:text-slate-300">
            {data.totalCount === 0
              ? 'Nenhum deck encontrado com esses filtros.'
              : `${data.totalCount} ${data.totalCount === 1 ? 'deck encontrado' : 'decks encontrados'}.`}
          </p>
          {data.items.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((deck) => (
                <li key={deck.id}>
                  <DeckSummaryCard deck={deck} formats={formats.data} variant="community" />
                </li>
              ))}
            </ul>
          ) : (
            data.totalCount > 0 && (
              <p>
                Não há decks nesta página.{' '}
                <Link
                  to={pageLink(filters, 1)}
                  className="text-blue-700 underline dark:text-blue-400"
                >
                  Ir para a primeira página
                </Link>
              </p>
            )
          )}
          {data.totalCount > 0 && (
            <nav aria-label="Paginação" className="flex flex-wrap items-center gap-4 text-sm">
              {filters.page > 1 && (
                <Link
                  to={pageLink(filters, Math.min(filters.page - 1, totalPages))}
                  className="font-medium text-blue-700 underline dark:text-blue-400"
                >
                  Anterior
                </Link>
              )}
              <span aria-current="page">
                Página {filters.page} de {totalPages}
              </span>
              {filters.page < totalPages && (
                <Link
                  to={pageLink(filters, filters.page + 1)}
                  className="font-medium text-blue-700 underline dark:text-blue-400"
                >
                  Próxima
                </Link>
              )}
            </nav>
          )}
        </div>
      )}
    </section>
  )
}
