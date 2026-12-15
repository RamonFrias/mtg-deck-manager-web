import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MyDecksPage } from '@/pages/MyDecksPage'
import { DECK_ID, formats, makeSummary } from '@/test/decks'
import { jsonResponse, mockApi } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

function renderMyDecks() {
  return renderRoutes([{ path: '/decks', element: <MyDecksPage /> }], { route: '/decks' })
}

describe('MyDecksPage', () => {
  it('lista os decks com formato, cores, contagens, selos e link', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      'GET /api/decks': () =>
        jsonResponse(200, [
          makeSummary(),
          makeSummary({
            id: 'd2',
            name: 'Krenko',
            format: 'commander',
            isPublic: false,
            isComplete: false,
            colors: [],
            counts: { main: 80, sideboard: 0, commander: 1 },
          }),
        ]),
    })
    renderMyDecks()

    const burn = (await screen.findByRole('link', { name: 'Burn' })).closest('article')!
    expect(screen.getByRole('link', { name: 'Burn' })).toHaveAttribute('href', `/decks/${DECK_ID}`)
    expect(burn).toHaveTextContent('Modern')
    expect(burn).toHaveTextContent('Deck 60 · Sideboard 15')
    expect(within(burn).getByRole('img', { name: 'Vermelho' })).toBeInTheDocument()
    expect(within(burn).getByText('Público')).toBeInTheDocument()
    expect(within(burn).queryByText('Incompleto')).not.toBeInTheDocument()

    const krenko = screen.getByRole('link', { name: 'Krenko' }).closest('article')!
    expect(krenko).toHaveTextContent('Commander')
    expect(krenko).toHaveTextContent('Deck 81 · Comandante 1')
    expect(within(krenko).getByRole('img', { name: 'Incolor' })).toBeInTheDocument()
    expect(within(krenko).getByText('Privado')).toBeInTheDocument()
    expect(within(krenko).getByText('Incompleto')).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'Novo deck' })).toHaveAttribute('href', '/decks/novo')
    expect(screen.getByRole('link', { name: 'Importar' })).toHaveAttribute(
      'href',
      '/decks/importar',
    )
  })

  it('sem decks, convida a criar ou importar', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      'GET /api/decks': () => jsonResponse(200, []),
    })
    renderMyDecks()

    expect(await screen.findByText(/Você ainda não tem decks/)).toBeInTheDocument()
  })

  it('avisa quando não consegue carregar', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      'GET /api/decks': () => jsonResponse(500),
    })
    renderMyDecks()

    expect(await screen.findByRole('alert')).toHaveTextContent('Algo deu errado no servidor.')
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument()
  })
})
