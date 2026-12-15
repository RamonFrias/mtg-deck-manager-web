import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { routes } from '@/router'
import { formats } from '@/test/decks'
import { jsonResponse, mockApi } from '@/test/fetch'

function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

describe('rotas', () => {
  it('carrega a comunidade sob demanda, sem login', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'GET /api/formats': () => jsonResponse(200, formats),
      'GET /api/community/decks': () =>
        jsonResponse(200, { items: [], page: 1, pageSize: 20, totalCount: 0 }),
    })
    renderApp('/comunidade')

    expect(await screen.findByRole('heading', { name: 'Comunidade' })).toBeInTheDocument()
  })

  it('manda para o login quem abre /decks/novo sem sessão', async () => {
    mockApi({ 'GET /api/auth/me': () => jsonResponse(401) })
    const router = renderApp('/decks/novo')

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?voltar=%2Fdecks%2Fnovo')
  })

  it('carrega a confirmação do e-mail sob demanda, sem login', async () => {
    mockApi({ 'GET /api/auth/me': () => jsonResponse(401) })
    renderApp('/confirmar-email')

    expect(await screen.findByRole('heading', { name: 'Confirmar e-mail' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nome de usuário')).toBeInTheDocument()
  })
})
