import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { NewDeckPage } from '@/pages/NewDeckPage'
import { DECK_ID, formats, makeDeck } from '@/test/decks'
import { jsonResponse, mockApi, sentBody } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

const SUGGESTIONS: Record<string, string[]> = {
  bolt: ['Lightning Bolt', 'Bolt Bend'],
  krenko: ['Krenko, Mob Boss'],
}

function renderEditor() {
  return renderRoutes(
    [
      { path: '/decks/novo', element: <NewDeckPage /> },
      { path: '/decks/:id', element: <p>Tela do deck</p> },
      { path: '/decks', element: <p>Meus decks</p> },
    ],
    { route: '/decks/novo' },
  )
}

function mockEditorApi(routes: Parameters<typeof mockApi>[0] = {}) {
  return mockApi({
    'GET /api/formats': () => jsonResponse(200, formats),
    'GET /api/cards/autocomplete': (_, url) =>
      jsonResponse(200, SUGGESTIONS[url.searchParams.get('q') ?? ''] ?? []),
    ...routes,
  })
}

/** Busca a carta e escolhe a primeira sugestão só com o teclado. */
async function addCardWithKeyboard(events: UserEvent, text: string, option: string) {
  const search = screen.getByRole('combobox', { name: 'Adicionar carta' })
  await events.clear(search)
  await events.type(search, text)
  await screen.findByRole('option', { name: option })
  await events.keyboard('{ArrowDown}')
  await events.keyboard('{Enter}')
}

async function fillBasics(events: UserEvent, format = 'modern') {
  await events.type(await screen.findByLabelText('Nome do deck'), 'Burn')
  await events.selectOptions(screen.getByLabelText('Formato'), format)
}

function zoneOptions() {
  return within(screen.getByLabelText('Adicionar em'))
    .getAllByRole('option')
    .map((option) => option.textContent)
}

describe('NewDeckPage (editor de deck)', () => {
  it('adiciona carta pelo autocomplete só com o teclado e atualiza o contador', async () => {
    mockEditorApi()
    renderEditor()
    const events = userEvent.setup()
    await fillBasics(events)

    const search = screen.getByRole('combobox', { name: 'Adicionar carta' })
    await events.type(search, 'bolt')
    const option = await screen.findByRole('option', { name: 'Lightning Bolt' })
    expect(search).toHaveAttribute('aria-expanded', 'true')

    await events.keyboard('{ArrowDown}')
    expect(search).toHaveAttribute('aria-activedescendant', option.id)
    expect(option).toHaveAttribute('aria-selected', 'true')
    await events.keyboard('{ArrowDown}{ArrowUp}')
    expect(search).toHaveAttribute('aria-activedescendant', option.id)

    await events.keyboard('{Enter}')

    expect(screen.getByLabelText('Quantidade de Lightning Bolt')).toHaveValue(1)
    expect(search).toHaveValue('')
    expect(search).toHaveFocus()
    expect(screen.getByText('Deck 1/60 mín.')).toBeInTheDocument()
    expect(screen.getByText('Sideboard 0/15')).toBeInTheDocument()

    // A mesma carta na mesma zona soma na linha que já existe.
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')
    expect(screen.getByLabelText('Quantidade de Lightning Bolt')).toHaveValue(2)
    expect(screen.getByText('Deck 2/60 mín.')).toBeInTheDocument()
  })

  it('não busca com menos de 2 letras e fecha a lista com Esc', async () => {
    const fetch = mockEditorApi()
    renderEditor()
    const events = userEvent.setup()
    const search = await screen.findByRole('combobox', { name: 'Adicionar carta' })

    await events.type(search, 'b')
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringContaining('/api/cards/autocomplete'),
      expect.anything(),
    )

    await events.type(search, 'olt')
    await screen.findByRole('option', { name: 'Lightning Bolt' })
    await events.keyboard('{Escape}')

    expect(screen.queryByRole('option', { name: 'Lightning Bolt' })).not.toBeInTheDocument()
    expect(search).toHaveAttribute('aria-expanded', 'false')
    expect(search).toHaveValue('bolt')
    expect(fetch).toHaveBeenCalledWith('/api/cards/autocomplete?q=bolt', expect.anything())
  })

  it('só oferece a zona Comandante no Commander, e Sideboard só onde existe', async () => {
    mockEditorApi()
    renderEditor()
    const events = userEvent.setup()

    await events.selectOptions(await screen.findByLabelText('Formato'), 'modern')
    expect(zoneOptions()).toEqual(['Deck', 'Sideboard'])

    await events.selectOptions(screen.getByLabelText('Formato'), 'commander')
    expect(zoneOptions()).toEqual(['Deck', 'Comandante'])
    expect(screen.getByText('Deck 0/100')).toBeInTheDocument()
    expect(screen.getByText('Comandante 0/1')).toBeInTheDocument()
    expect(screen.queryByText(/^Sideboard/)).not.toBeInTheDocument()

    await events.selectOptions(screen.getByLabelText('Adicionar em'), 'commander')
    await addCardWithKeyboard(events, 'krenko', 'Krenko, Mob Boss')
    expect(screen.getByLabelText('Zona de Krenko, Mob Boss')).toHaveValue('commander')
    expect(screen.getByText('Comandante 1/1')).toBeInTheDocument()
    expect(screen.getByText('Deck 1/100')).toBeInTheDocument()
  })

  it('valida antes de chamar a API', async () => {
    const fetch = mockEditorApi()
    renderEditor()
    const events = userEvent.setup()

    await events.click(await screen.findByRole('button', { name: 'Criar deck' }))

    const name = screen.getByLabelText('Nome do deck')
    await waitFor(() =>
      expect(name).toHaveAccessibleDescription(expect.stringContaining('Informe o nome do deck.')),
    )
    expect(screen.getByLabelText('Formato')).toHaveAccessibleDescription(
      'Escolha o formato do deck.',
    )
    expect(name).toHaveFocus()
    expect(fetch).not.toHaveBeenCalledWith('/api/decks', expect.anything())
  })

  it('cria o deck com o que foi montado e abre a tela dele', async () => {
    let body: unknown
    mockEditorApi({
      'POST /api/decks': (init) => {
        body = sentBody(init)
        return jsonResponse(201, makeDeck())
      },
    })
    const { router } = renderEditor()
    const events = userEvent.setup()
    await fillBasics(events)
    await events.click(screen.getByLabelText('Deck público'))
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')
    const quantity = screen.getByLabelText('Quantidade de Lightning Bolt')
    await events.clear(quantity)
    await events.type(quantity, '4')

    await events.click(screen.getByRole('button', { name: 'Criar deck' }))

    expect(await screen.findByText('Tela do deck')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`/decks/${DECK_ID}`)
    expect(body).toEqual({
      name: 'Burn',
      description: null,
      format: 'modern',
      isPublic: true,
      cards: [{ name: 'Lightning Bolt', quantity: 4, zone: 'main' }],
    })
  })

  it('mostra o 422 com o que bloqueou e os avisos', async () => {
    mockEditorApi({
      'POST /api/decks': () =>
        jsonResponse(422, {
          status: 422,
          title: 'O deck não respeita as regras do formato.',
          detail: 'O sideboard pode ter no máximo 15 cartas; tem 16.',
          ruleErrors: [
            {
              code: 'sideboard_over_max',
              message: 'O sideboard pode ter no máximo 15 cartas; tem 16.',
              cardName: null,
            },
          ],
          warnings: [
            {
              code: 'below_min',
              message: 'Deck incompleto: o mínimo do Modern é 60 cartas no deck principal; tem 1.',
              cardName: null,
            },
          ],
        }),
    })
    renderEditor()
    const events = userEvent.setup()
    await fillBasics(events)
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')

    await events.click(screen.getByRole('button', { name: 'Criar deck' }))

    const alert = await screen.findByText('O deck não respeita as regras do formato.')
    const box = alert.closest('[role="alert"]')
    expect(box).toHaveTextContent('O sideboard pode ter no máximo 15 cartas; tem 16.')
    expect(box).toHaveFocus()
    expect(screen.getByRole('region', { name: 'Avisos' })).toHaveTextContent(
      'Deck incompleto: o mínimo do Modern é 60 cartas no deck principal; tem 1.',
    )
  })

  it('leva o 400 da API para o nome do deck e para a linha da carta', async () => {
    mockEditorApi({
      'POST /api/decks': () =>
        jsonResponse(400, {
          status: 400,
          title: 'Dados do deck inválidos.',
          errors: {
            name: ['O nome do deck pode ter no máximo 100 caracteres.'],
            'cards[0].name': ['Carta não encontrada: Lightning Bolt.'],
          },
        }),
    })
    renderEditor()
    const events = userEvent.setup()
    await fillBasics(events)
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')

    await events.click(screen.getByRole('button', { name: 'Criar deck' }))

    const name = screen.getByLabelText('Nome do deck')
    await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'))
    expect(name).toHaveAccessibleDescription(
      expect.stringContaining('O nome do deck pode ter no máximo 100 caracteres.'),
    )
    expect(name).toHaveFocus()
    const card = screen.getByLabelText('Carta 1')
    expect(card).toHaveAttribute('aria-invalid', 'true')
    expect(card).toHaveAccessibleDescription('Carta não encontrada: Lightning Bolt.')
  })

  it('põe o foco na linha da carta quando só ela tem erro', async () => {
    mockEditorApi({
      'POST /api/decks': () =>
        jsonResponse(400, {
          status: 400,
          errors: { 'cards[0].quantity': ['A quantidade vai de 1 a 250.'] },
        }),
    })
    renderEditor()
    const events = userEvent.setup()
    await fillBasics(events)
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')

    await events.click(screen.getByRole('button', { name: 'Criar deck' }))

    const quantity = screen.getByLabelText('Quantidade de Lightning Bolt')
    await waitFor(() => expect(quantity).toHaveFocus())
    expect(quantity).toHaveAccessibleDescription('A quantidade vai de 1 a 250.')
  })

  it('não deixa escolher sugestão de um termo anterior enquanto busca de novo', async () => {
    mockEditorApi({
      'GET /api/cards/autocomplete': (_, url) =>
        url.searchParams.get('q') === 'bo'
          ? jsonResponse(200, ['Bolt Bend'])
          : new Promise<Response>(() => {}), // a busca nova não responde
    })
    renderEditor()
    const events = userEvent.setup()
    const search = await screen.findByRole('combobox', { name: 'Adicionar carta' })

    await events.type(search, 'bo')
    await screen.findByRole('option', { name: 'Bolt Bend' })
    await events.type(search, 'lt')
    await events.keyboard('{ArrowDown}{Enter}')

    expect(screen.queryByRole('option', { name: 'Bolt Bend' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Quantidade de Bolt Bend')).not.toBeInTheDocument()
    expect(screen.getByText('Buscando cartas...')).toBeInTheDocument()
  })

  it('avisa quando a busca de cartas está fora do ar (503)', async () => {
    mockEditorApi({ 'GET /api/cards/autocomplete': () => jsonResponse(503) })
    renderEditor()
    const events = userEvent.setup()

    await events.type(await screen.findByRole('combobox', { name: 'Adicionar carta' }), 'bolt')

    expect(
      await screen.findByText(
        'A busca de cartas está fora do ar agora. Tente de novo em instantes.',
      ),
    ).toBeInTheDocument()
  })
})
