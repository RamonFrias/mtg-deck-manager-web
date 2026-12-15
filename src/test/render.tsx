import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter, createMemoryRouter, type InitialEntry, type RouteObject } from 'react-router'
import { RouterProvider } from 'react-router/dom'

function createTestQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

/** Renderiza um componente com React Query (sem retry) e rotas em memória. */
export function renderWithProviders(ui: ReactElement, { route = '/' } = {}) {
  const client = createTestQueryClient()
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

/**
 * Renderiza um conjunto de rotas (para testar redirecionamentos). `router.state.location` diz onde o
 * usuário foi parar.
 */
export function renderRoutes(
  routes: RouteObject[],
  { route = '/' }: { route?: InitialEntry } = {},
) {
  const client = createTestQueryClient()
  const router = createMemoryRouter(routes, { initialEntries: [route] })
  const result = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { ...result, router, client }
}
