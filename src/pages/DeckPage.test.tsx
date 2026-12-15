import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DeckPage } from '@/pages/DeckPage'
import { DECK_ID, formats, makeDeck, sessionUser } from '@/test/decks'
import { jsonResponse, mockApi, textResponse } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

const ARENA_TEXT = 'Deck\n4 Lightning Bolt\n20 Mountain\n'

function renderDeck(route = `/decks/${DECK_ID}`) {
  return renderRoutes(
    [
      { path: '/decks/:id', element: <DeckPage /> },
      { path: '/decks', element: <p>Meus decks</p> },
      { path: '/entrar', element: <p>Tela de login</p> },
    ],
    { route },
  )
}

describe('DeckPage', () => {
  it('mostra o deck por zona, com imagem lazy, custo de mana, avisos e dono', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(200, makeDeck({ isOwner: false })),
    })
    renderDeck()

    expect(await screen.findByRole('heading', { level: 1, name: 'Burn' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Deck (24)' })).toBeInTheDocument()
    const image = screen.getByRole('img', { name: 'Lightning Bolt' })
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image).toHaveAttribute('src', 'https://cards.scryfall.io/normal/front/bolt.jpg')
    expect(screen.getByText('{R}')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Vermelho' })).toBeInTheDocument()
    expect(screen.getByText('Incompleto')).toBeInTheDocument()
    expect(screen.getByText(sessionUser.userName)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Avisos' })).toHaveTextContent(
      'Deck incompleto: o mínimo do Modern é 60 cartas no deck principal; tem 24.',
    )
  })

  it('quem não é o dono não vê Editar nem Excluir', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(200, makeDeck({ isOwner: false })),
    })
    renderDeck()

    expect(await screen.findByRole('button', { name: 'Exportar para Arena' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Excluir' })).not.toBeInTheDocument()
  })

  it('o dono edita e exclui, com confirmação acessível', async () => {
    const fetch = mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(200, makeDeck()),
      [`DELETE /api/decks/${DECK_ID}`]: () => new Response(null, { status: 204 }),
    })
    const { router } = renderDeck()
    const events = userEvent.setup()

    expect(await screen.findByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      `/decks/${DECK_ID}/editar`,
    )
    const remove = screen.getByRole('button', { name: 'Excluir' })

    // Esc fecha sem excluir e devolve o foco para o botão.
    await events.click(remove)
    const dialog = screen.getByRole('alertdialog', { name: 'Excluir o deck Burn?' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    await events.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(remove).toHaveFocus()

    // O Tab fica preso dentro do diálogo.
    await events.click(remove)
    await events.tab()
    expect(screen.getByRole('button', { name: 'Excluir deck' })).toHaveFocus()
    await events.tab()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus()

    await events.click(screen.getByRole('button', { name: 'Excluir deck' }))

    expect(await screen.findByText('Meus decks')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/decks')
    expect(fetch).toHaveBeenCalledWith(
      `/api/decks/${DECK_ID}`,
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('enquanto exclui, o foco continua preso no diálogo', async () => {
    let answer: (response: Response) => void = () => {}
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(200, makeDeck()),
      [`DELETE /api/decks/${DECK_ID}`]: () =>
        new Promise<Response>((resolve) => (answer = resolve)),
    })
    renderDeck()
    const events = userEvent.setup()

    await events.click(await screen.findByRole('button', { name: 'Excluir' }))
    await events.click(screen.getByRole('button', { name: 'Excluir deck' }))

    const pending = await screen.findByRole('button', { name: 'Excluindo...' })
    expect(pending).toHaveAttribute('aria-disabled', 'true')
    expect(pending).toHaveFocus()
    await events.keyboard('{Escape}')
    await events.tab()
    expect(screen.getByRole('alertdialog')).toContainElement(document.activeElement as HTMLElement)
    answer(new Response(null, { status: 204 }))
    expect(await screen.findByText('Meus decks')).toBeInTheDocument()
  })

  it('mostra o erro da exclusão dentro do diálogo', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(200, makeDeck()),
      [`DELETE /api/decks/${DECK_ID}`]: () =>
        jsonResponse(403, { status: 403, title: 'Só o dono pode alterar este deck.' }),
    })
    renderDeck()
    const events = userEvent.setup()

    await events.click(await screen.findByRole('button', { name: 'Excluir' }))
    await events.click(screen.getByRole('button', { name: 'Excluir deck' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Só o dono pode alterar este deck.')
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  })

  it('exporta para o Arena: copia a lista e oferece o .txt', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () =>
        jsonResponse(200, makeDeck({ isOwner: false, name: 'Burn: 2026/12' })),
      [`GET /api/decks/${DECK_ID}/export`]: () => textResponse(200, ARENA_TEXT),
    })
    renderDeck()
    const events = userEvent.setup()

    await events.click(await screen.findByRole('button', { name: 'Exportar para Arena' }))

    expect(
      await screen.findByText(
        'Lista copiada para a área de transferência. É só colar no MTG Arena.',
      ),
    ).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe(ARENA_TEXT)
    expect(screen.getByLabelText('Lista no formato do MTG Arena')).toHaveValue(ARENA_TEXT)
    const download = screen.getByRole('link', { name: 'Baixar .txt' })
    expect(download).toHaveAttribute('download', 'Burn- 2026-12.txt')
    expect(download).toHaveAttribute(
      'href',
      `data:text/plain;charset=utf-8,${encodeURIComponent(ARENA_TEXT)}`,
    )
  })

  it('se não der para copiar, deixa a lista para copiar à mão', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(200, makeDeck({ isOwner: false })),
      [`GET /api/decks/${DECK_ID}/export`]: () => textResponse(200, ARENA_TEXT),
    })
    renderDeck()
    const events = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error('negado')) },
    })

    await events.click(await screen.findByRole('button', { name: 'Exportar para Arena' }))

    expect(
      await screen.findByText('Não foi possível copiar automaticamente. Copie a lista abaixo.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Lista no formato do MTG Arena')).toHaveValue(ARENA_TEXT)
  })

  it('no 404, sem sessão, sugere entrar na conta', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'GET /api/formats': () => jsonResponse(200, formats),
      [`GET /api/decks/${DECK_ID}`]: () => jsonResponse(404, { status: 404 }),
    })
    renderDeck()

    expect(await screen.findByRole('heading', { name: 'Deck não encontrado' })).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'entre na sua conta' })).toHaveAttribute(
        'href',
        `/entrar?voltar=%2Fdecks%2F${DECK_ID}`,
      ),
    )
  })
})
