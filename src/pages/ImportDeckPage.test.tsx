import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ImportDeckPage } from '@/pages/ImportDeckPage'
import { DECK_ID, formats, makeDeck } from '@/test/decks'
import { jsonResponse, mockApi, sentBody } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

const LIST = 'Deck\n4 Lightning Bolt\n20 Mountain'

function renderImport() {
  return renderRoutes(
    [
      { path: '/decks/importar', element: <ImportDeckPage /> },
      { path: '/decks/:id', element: <p>Tela do deck</p> },
    ],
    { route: '/decks/importar' },
  )
}

async function fillAndSubmit(text = LIST) {
  const events = userEvent.setup()
  const list = await screen.findByLabelText('Lista do deck')
  await events.click(list)
  await events.paste(text)
  await events.selectOptions(screen.getByLabelText('Formato'), 'modern')
  await events.click(screen.getByRole('button', { name: 'Importar deck' }))
}

describe('ImportDeckPage', () => {
  it('pede a lista e o formato antes de chamar a API', async () => {
    const fetch = mockApi({ 'GET /api/formats': () => jsonResponse(200, formats) })
    renderImport()

    await userEvent.click(await screen.findByRole('button', { name: 'Importar deck' }))

    const list = screen.getByLabelText('Lista do deck')
    await waitFor(() => expect(list).toHaveAttribute('aria-invalid', 'true'))
    expect(list).toHaveAccessibleDescription(expect.stringContaining('Cole a lista do deck.'))
    expect(screen.getByLabelText('Formato')).toHaveAccessibleDescription(
      'Escolha o formato do deck.',
    )
    expect(fetch).toHaveBeenCalledTimes(1) // só os formatos
  })

  it('mostra os erros da lista linha por linha', async () => {
    const lines = [
      'Linha 2: não entendi "Lightning Bolt". Use "quantidade nome", como "4 Lightning Bolt".',
      'Linha 3: a quantidade vai de 1 a 250.',
    ]
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      'POST /api/decks/import': () =>
        jsonResponse(400, {
          status: 400,
          title: 'Dados do deck inválidos.',
          errors: { text: lines },
        }),
    })
    renderImport()

    await fillAndSubmit()

    const list = screen.getByLabelText('Lista do deck')
    await waitFor(() => expect(list).toHaveAttribute('aria-invalid', 'true'))
    const errorId = list
      .getAttribute('aria-describedby')
      ?.split(' ')
      .find((id) => id.endsWith('-erro'))
    const items = within(document.getElementById(errorId ?? '') as HTMLElement).getAllByRole(
      'listitem',
    )
    expect(items.map((item) => item.textContent)).toEqual(lines)
    expect(list).toHaveFocus()
  })

  it('mostra o 422 do formato', async () => {
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      'POST /api/decks/import': () =>
        jsonResponse(422, {
          status: 422,
          title: 'O deck não respeita as regras do formato.',
          ruleErrors: [
            {
              code: 'too_many_copies',
              message: 'Lightning Bolt: no máximo 4 cópias; tem 5.',
              cardName: 'Lightning Bolt',
            },
          ],
          warnings: [],
        }),
    })
    renderImport()

    await fillAndSubmit()

    expect(
      await screen.findByText('Lightning Bolt: no máximo 4 cópias; tem 5.'),
    ).toBeInTheDocument()
  })

  it('importa e vai para o deck criado', async () => {
    let body: unknown
    mockApi({
      'GET /api/formats': () => jsonResponse(200, formats),
      'POST /api/decks/import': (init) => {
        body = sentBody(init)
        return jsonResponse(201, makeDeck())
      },
    })
    const { router } = renderImport()

    await fillAndSubmit()

    expect(await screen.findByText('Tela do deck')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`/decks/${DECK_ID}`)
    expect(body).toEqual({ name: null, format: 'modern', isPublic: false, text: LIST })
  })
})
