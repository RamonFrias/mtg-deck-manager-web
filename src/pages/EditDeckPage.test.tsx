import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { EditDeckPage } from '@/pages/EditDeckPage'
import { DECK_ID, formats, makeDeck } from '@/test/decks'
import { jsonResponse, mockApi, sentBody } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

function renderEdit() {
  return renderRoutes(
    [
      { path: '/decks/:id/editar', element: <EditDeckPage /> },
      { path: '/decks/:id', element: <p>Tela do deck</p> },
    ],
    { route: `/decks/${DECK_ID}/editar` },
  )
}

const sideboardDeck = makeDeck({
  cards: [
    ...makeDeck().cards,
    {
      name: 'Pyroblast',
      quantity: 16,
      zone: 'sideboard',
      scryfallId: 'a3',
      manaCost: '{R}',
      typeLine: 'Instant',
      cmc: 1,
      imageUrl: null,
    },
  ],
})

describe('EditDeckPage', () => {
  it('abre com as cartas do deck e destaca o sideboard acima do máximo', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(200, sideboardDeck),
    })
    renderEdit()

    expect(await screen.findByLabelText('Nome do deck')).toHaveValue('Burn')
    expect(screen.getByLabelText('Formato')).toHaveValue('modern')
    expect(screen.getByLabelText('Quantidade de Lightning Bolt')).toHaveValue(4)
    expect(screen.getByText('Deck 24/60 mín.')).toBeInTheDocument()
    const sideboard = screen.getByText(/^Sideboard 16\/15/)
    expect(sideboard).toHaveTextContent('Sideboard 16/15 (acima do máximo)')
    expect(sideboard).toHaveClass('text-red-800')
    expect(screen.getByRole('list', { name: 'Contagem por zona' })).toHaveAttribute(
      'aria-live',
      'polite',
    )
  })

  it('avisa as cópias acima do limite, sem contar terreno básico', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(200, makeDeck()),
    })
    renderEdit()
    const events = userEvent.setup()

    const bolt = await screen.findByLabelText('Quantidade de Lightning Bolt')
    await events.clear(bolt)
    await events.type(bolt, '5')

    expect(screen.getByText('Lightning Bolt: no máximo 4 cópias; tem 5.')).toBeInTheDocument()
    expect(bolt).toHaveAccessibleDescription('Lightning Bolt: no máximo 4 cópias; tem 5.')
    expect(screen.queryByText(/Mountain: no máximo/)).not.toBeInTheDocument()
    expect(screen.getByText('Deck 25/60 mín.')).toBeInTheDocument()
  })

  it('remove carta, salva com PUT e volta para o deck', async () => {
    let body: unknown
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(200, makeDeck()),
      [`PUT /api/decks/${DECK_ID}`]: (init) => {
        body = sentBody(init)
        return jsonResponse(200, makeDeck())
      },
    })
    const { router } = renderEdit()
    const events = userEvent.setup()

    await events.click(await screen.findByRole('button', { name: 'Remover Mountain' }))
    expect(screen.queryByLabelText('Quantidade de Mountain')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Adicionar carta' })).toHaveFocus()
    await events.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('Tela do deck')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`/decks/${DECK_ID}`)
    expect(body).toEqual({
      name: 'Burn',
      description: 'Queima tudo.',
      format: 'modern',
      isPublic: true,
      cards: [{ name: 'Lightning Bolt', quantity: 4, zone: 'main' }],
    })
  })

  it('não deixa editar deck de outra pessoa', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(200, makeDeck({ isOwner: false })),
    })
    renderEdit()

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Só o dono pode editar este deck.'),
    )
    expect(screen.queryByLabelText('Nome do deck')).not.toBeInTheDocument()
  })

  it('mostra que o deck não existe no 404', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(404, { status: 404 }),
    })
    renderEdit()

    expect(await screen.findByRole('heading', { name: 'Deck não encontrado' })).toBeInTheDocument()
  })
})
