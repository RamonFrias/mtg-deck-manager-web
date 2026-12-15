import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AppLayout } from '@/components/AppLayout'
import { RequireAuth } from '@/features/auth/components/RequireAuth'
import { jsonResponse, mockApi } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

const user = { id: '1', userName: 'Jace', email: 'jace@exemplo.com', emailConfirmed: true }

function renderLayout(route = '/') {
  return renderRoutes(
    [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <p>Início</p> },
          { path: '/entrar', element: <p>Tela de login</p> },
          {
            element: <RequireAuth />,
            children: [{ path: '/decks', element: <p>Lista dos meus decks</p> }],
          },
        ],
      },
    ],
    { route },
  )
}

/** /me logado até o logout; depois responde 401 com atraso, como numa rede de verdade. */
function mockSession() {
  let loggedIn = true
  return mockApi({
    'GET /api/auth/me': () =>
      loggedIn
        ? jsonResponse(200, user)
        : new Promise<Response>((resolve) => setTimeout(() => resolve(jsonResponse(401)), 30)),
    'POST /api/auth/logout': () => {
      loggedIn = false
      return new Response(null, { status: 204 })
    },
  })
}

describe('AppLayout', () => {
  it('deslogado, mostra os links de Entrar e Cadastrar', async () => {
    mockApi({ 'GET /api/auth/me': () => jsonResponse(401) })
    renderLayout()

    const nav = screen.getByRole('navigation', { name: 'Principal' })
    expect(await within(nav).findByRole('link', { name: 'Entrar' })).toHaveAttribute(
      'href',
      '/entrar',
    )
    expect(within(nav).getByRole('link', { name: 'Cadastrar' })).toHaveAttribute(
      'href',
      '/cadastro',
    )
    expect(within(nav).getByRole('link', { name: 'Comunidade' })).toHaveAttribute(
      'href',
      '/comunidade',
    )
    expect(within(nav).queryByRole('link', { name: 'Meus decks' })).not.toBeInTheDocument()
  })

  it('logado, mostra os links de Comunidade e Meus decks', async () => {
    mockSession()
    renderLayout('/')

    const nav = screen.getByRole('navigation', { name: 'Principal' })
    expect(await within(nav).findByRole('link', { name: 'Meus decks' })).toHaveAttribute(
      'href',
      '/decks',
    )
    expect(within(nav).getByRole('link', { name: 'Comunidade' })).toHaveAttribute(
      'href',
      '/comunidade',
    )
  })

  it('logado, mostra o nome e sai da conta voltando para o início', async () => {
    const fetch = mockSession()
    const { router } = renderLayout('/')

    expect(await screen.findByText('Jace')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }))

    expect(await screen.findByRole('link', { name: 'Entrar' })).toBeInTheDocument()
    expect(screen.queryByText('Jace')).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('sair numa rota protegida vai direto para o início, sem passar pelo login', async () => {
    mockSession()
    const { router } = renderLayout('/decks')
    const visited: string[] = []
    router.subscribe((state) => visited.push(state.location.pathname))

    expect(await screen.findByText('Lista dos meus decks')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }))

    expect(await screen.findByRole('link', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    expect(visited).not.toContain('/entrar')
  })
})
