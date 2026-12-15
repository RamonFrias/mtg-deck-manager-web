import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CommunityPage } from '@/pages/CommunityPage'
import { formats, makeSummary } from '@/test/decks'
import { jsonResponse, mockApi } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

function renderCommunity(route = '/comunidade') {
  return renderRoutes([{ path: '/comunidade', element: <CommunityPage /> }], { route })
}

/** Guarda os parâmetros de cada chamada à comunidade e responde com 45 decks (3 páginas de 20). */
function mockCommunity() {
  const calls: URLSearchParams[] = []
  mockApi({
    'GET /api/formats': () => jsonResponse(200, formats),
    'GET /api/community/decks': (_, url) => {
      calls.push(url.searchParams)
      const page = Number(url.searchParams.get('page') ?? '1')
      return jsonResponse(200, {
        items: [
          makeSummary({
            id: `p${page}`,
            name: `Deck da página ${page}`,
            owner: { id: 'o', userName: 'Chandra' },
          }),
        ],
        page,
        pageSize: 20,
        totalCount: 45,
      })
    },
  })
  return calls
}

describe('CommunityPage', () => {
  it('lista os decks públicos com o dono e o total', async () => {
    mockCommunity()
    renderCommunity()

    const card = (await screen.findByRole('link', { name: 'Deck da página 1' })).closest('article')!
    expect(card).toHaveTextContent('por Chandra')
    expect(screen.getByText('45 decks encontrados.')).toBeInTheDocument()
    expect(screen.getByText('Página 1 de 3')).toBeInTheDocument()
  })

  it('guarda os filtros na URL e manda para a API', async () => {
    const calls = mockCommunity()
    const { router } = renderCommunity()
    const events = userEvent.setup()

    await events.selectOptions(await screen.findByLabelText('Formato'), 'commander')
    await events.click(screen.getByRole('button', { name: 'Vermelho' }))
    await events.click(screen.getByRole('button', { name: 'Azul' }))
    expect(screen.getByRole('button', { name: 'Vermelho' })).toHaveAttribute('aria-pressed', 'true')

    await events.type(screen.getByLabelText('Nome do deck'), 'goblin')
    await events.type(screen.getByLabelText('Dono'), 'chan')
    await events.click(screen.getByRole('button', { name: 'Buscar' }))

    await waitFor(() =>
      expect(router.state.location.search).toBe(
        '?formato=commander&cores=UR&busca=goblin&dono=chan',
      ),
    )
    await waitFor(() =>
      expect(calls.at(-1)?.toString()).toBe(
        'format=commander&colors=UR&q=goblin&owner=chan&page=1',
      ),
    )

    // "Incolor" troca as cores por "só incolores".
    await events.click(screen.getByRole('button', { name: 'Incolor' }))
    await waitFor(() => expect(router.state.location.search).toContain('cores=C'))
    expect(screen.getByRole('button', { name: 'Vermelho' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('lê os filtros da URL ao abrir', async () => {
    const calls = mockCommunity()
    renderCommunity('/comunidade?formato=modern&cores=rw&busca=burn&dono=jace&pagina=2')

    expect(await screen.findByLabelText('Formato')).toHaveValue('modern')
    expect(screen.getByRole('button', { name: 'Branco' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Vermelho' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Nome do deck')).toHaveValue('burn')
    expect(screen.getByLabelText('Dono')).toHaveValue('jace')
    await waitFor(() =>
      expect(calls.at(-1)?.toString()).toBe('format=modern&colors=WR&q=burn&owner=jace&page=2'),
    )
  })

  it('pagina pela URL e volta para a página 1 ao mudar um filtro', async () => {
    const calls = mockCommunity()
    const { router } = renderCommunity('/comunidade?formato=modern')
    const events = userEvent.setup()

    const pagination = await screen.findByRole('navigation', { name: 'Paginação' })
    expect(within(pagination).queryByRole('link', { name: 'Anterior' })).not.toBeInTheDocument()
    await events.click(within(pagination).getByRole('link', { name: 'Próxima' }))

    expect(await screen.findByRole('link', { name: 'Deck da página 2' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?formato=modern&pagina=2')
    expect(calls.at(-1)?.get('page')).toBe('2')
    expect(screen.getByText('Página 2 de 3')).toBeInTheDocument()

    await events.click(screen.getByRole('link', { name: 'Próxima' }))
    expect(await screen.findByText('Página 3 de 3')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Próxima' })).not.toBeInTheDocument()

    await events.click(screen.getByRole('button', { name: 'Verde' }))
    await waitFor(() => expect(router.state.location.search).toBe('?formato=modern&cores=G'))
  })

  it('a busca não tira o foco e os campos acompanham o Voltar do navegador', async () => {
    mockCommunity()
    const { router } = renderCommunity()
    const events = userEvent.setup()

    const name = await screen.findByLabelText('Nome do deck')
    await events.type(name, 'goblin{Enter}')
    await waitFor(() => expect(router.state.location.search).toBe('?busca=goblin'))
    expect(screen.getByLabelText('Nome do deck')).toBe(name)
    expect(name).toHaveFocus()

    await router.navigate(-1)
    await waitFor(() => expect(name).toHaveValue(''))
  })

  it('mostra os erros de filtro da API', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      'GET /api/community/decks': () =>
        jsonResponse(400, {
          status: 400,
          title: 'Filtros inválidos.',
          errors: { q: ['A busca pode ter no máximo 100 caracteres.'] },
        }),
    })
    renderCommunity('/comunidade?busca=x')

    expect(await screen.findByRole('alert')).toHaveTextContent('Filtros inválidos.')
    expect(screen.getByText('A busca pode ter no máximo 100 caracteres.')).toBeInTheDocument()
  })
})
