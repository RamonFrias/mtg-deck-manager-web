import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RequireAuth } from '@/features/auth/components/RequireAuth'
import { jsonResponse, mockApi } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

const routes = [
  { path: '/entrar', element: <p>Tela de login</p> },
  {
    element: <RequireAuth />,
    children: [{ path: '/decks/:id', element: <p>Deck privado</p> }],
  },
]

describe('RequireAuth', () => {
  it('sem sessão, manda para /entrar guardando só o caminho de volta', async () => {
    mockApi({ 'GET /api/auth/me': () => jsonResponse(401) })
    const { router } = renderRoutes(routes, { route: '/decks/42?busca=dragao' })

    expect(await screen.findByText('Tela de login')).toBeInTheDocument()
    expect(screen.queryByText('Deck privado')).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/entrar')
    expect(router.state.location.search).toBe('?voltar=%2Fdecks%2F42')
  })

  it('com sessão, mostra a rota', async () => {
    mockApi({
      'GET /api/auth/me': () =>
        jsonResponse(200, {
          id: '1',
          userName: 'Jace',
          email: 'jace@exemplo.com',
          emailConfirmed: true,
        }),
    })
    renderRoutes(routes, { route: '/decks/42' })

    expect(await screen.findByText('Deck privado')).toBeInTheDocument()
  })

  it('se não der para verificar a sessão, avisa em vez de mandar para o login', async () => {
    mockApi({ 'GET /api/auth/me': () => jsonResponse(503) })
    renderRoutes(routes, { route: '/decks/42' })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível verificar sua sessão.',
    )
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
  })
})
