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

describe('NewDeckPage (quantidade ao adicionar carta)', () => {
  it('adiciona 4 cópias só com o teclado, sem enviar o deck, e volta para 1', async () => {
    const fetch = mockEditorApi()
    renderEditor()
    const events = userEvent.setup()
    await fillBasics(events)

    screen.getByLabelText('Adicionar em').focus()
    await events.tab()
    const quantity = screen.getByLabelText('Quantidade')
    expect(quantity).toHaveFocus()
    expect(quantity).toHaveValue(1)
    await events.clear(quantity)
    await events.keyboard('4{Enter}')

    // Enter na quantidade leva para a busca e não envia o formulário.
    const search = screen.getByRole('combobox', { name: 'Adicionar carta' })
    expect(search).toHaveFocus()
    await events.keyboard('bolt')
    await screen.findByRole('option', { name: 'Lightning Bolt' })
    await events.keyboard('{ArrowDown}{Enter}')

    expect(screen.getByLabelText('Quantidade de Lightning Bolt')).toHaveValue(4)
    expect(screen.getByText('Deck 4/60 mín.')).toBeInTheDocument()
    expect(screen.getByText('4 cópias de Lightning Bolt adicionadas em Deck.')).toBeInTheDocument()
    expect(quantity).toHaveValue(1)
    expect(search).toHaveValue('')
    expect(search).toHaveFocus()
    expect(fetch).not.toHaveBeenCalledWith('/api/decks', expect.anything())
  })

  it('soma a quantidade numa carta repetida e só avisa ao passar do limite', async () => {
    let body: unknown
    mockEditorApi({
      'POST /api/decks': (init) => {
        body = sentBody(init)
        return jsonResponse(201, makeDeck())
      },
    })
    renderEditor()
    const events = userEvent.setup()
    await fillBasics(events)

    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')
    const quantity = screen.getByLabelText('Quantidade')
    await events.clear(quantity)
    await events.type(quantity, '3')
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')

    const row = screen.getByLabelText('Quantidade de Lightning Bolt')
    expect(row).toHaveValue(4)
    expect(screen.queryByText(/Lightning Bolt: no máximo/)).not.toBeInTheDocument()

    await events.clear(quantity)
    await events.type(quantity, '2')
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')

    expect(screen.getAllByLabelText(/^Quantidade de /)).toHaveLength(1)
    expect(row).toHaveValue(6)
    expect(row).toHaveAccessibleDescription('Lightning Bolt: no máximo 4 cópias; tem 6.')

    // O aviso não bloqueia: quem decide é a API.
    await events.click(screen.getByRole('button', { name: 'Criar deck' }))
    await screen.findByText('Tela do deck')
    expect(body).toMatchObject({ cards: [{ name: 'Lightning Bolt', quantity: 6, zone: 'main' }] })
  })

  it('soma que passa de 250 mostra o erro na linha na hora', async () => {
    mockEditorApi()
    renderEditor()
    const events = userEvent.setup()
    await fillBasics(events, 'casual')

    const quantity = screen.getByLabelText('Quantidade')
    await events.clear(quantity)
    await events.type(quantity, '250')
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')
    const row = screen.getByLabelText('Quantidade de Lightning Bolt')
    expect(row).not.toHaveAttribute('aria-invalid')

    await events.clear(quantity)
    await events.type(quantity, '5')
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')

    expect(row).toHaveValue(255)
    await waitFor(() => expect(row).toHaveAttribute('aria-invalid', 'true'))
    expect(row).toHaveAccessibleDescription('A quantidade vai de 1 a 250.')
    expect(
      screen.getByText(
        '5 cópias de Lightning Bolt adicionadas em Deck. A linha ficou com 255; o máximo é 250.',
      ),
    ).toBeInTheDocument()
  })

  it('mostra o limite de cópias do formato ao lado da quantidade', async () => {
    mockEditorApi()
    renderEditor()
    const events = userEvent.setup()
    const format = await screen.findByLabelText('Formato')
    const quantity = screen.getByLabelText('Quantidade')
    expect(quantity).not.toHaveAccessibleDescription()

    await events.selectOptions(format, 'modern')
    expect(quantity).toHaveAccessibleDescription('Até 4 cópias; terrenos básicos sem limite.')

    await events.selectOptions(format, 'commander')
    expect(quantity).toHaveAccessibleDescription('1 cópia por carta; terrenos básicos sem limite.')

    await events.selectOptions(format, 'casual')
    expect(quantity).toHaveAccessibleDescription('Sem limite de cópias.')
  })

  it('avisa o singleton do Commander ao adicionar mais de uma cópia', async () => {
    mockEditorApi()
    renderEditor()
    const events = userEvent.setup()
    await fillBasics(events, 'commander')

    const quantity = screen.getByLabelText('Quantidade')
    await events.clear(quantity)
    await events.type(quantity, '2')
    await addCardWithKeyboard(events, 'krenko', 'Krenko, Mob Boss')

    expect(screen.getByLabelText('Quantidade de Krenko, Mob Boss')).toHaveValue(2)
    expect(
      screen.getByText(
        'Krenko, Mob Boss: o Commander só aceita 1 cópia de cada carta (exceto terrenos básicos); tem 2.',
      ),
    ).toBeInTheDocument()
  })

  it('não adiciona com quantidade inválida e mostra o erro no campo', async () => {
    mockEditorApi()
    renderEditor()
    const events = userEvent.setup()
    await fillBasics(events)

    const quantity = screen.getByLabelText('Quantidade')
    await events.clear(quantity)
    await events.type(quantity, '0')
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')

    expect(quantity).toHaveAttribute('aria-invalid', 'true')
    expect(quantity).toHaveAccessibleDescription(
      expect.stringContaining('A quantidade vai de 1 a 250.'),
    )
    expect(quantity).toHaveFocus()
    expect(screen.queryByLabelText('Quantidade de Lightning Bolt')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Adicionar carta' })).toHaveValue('bolt')

    await events.clear(quantity)
    await events.keyboard('{Enter}')
    expect(quantity).toHaveAccessibleDescription(expect.stringContaining('Informe a quantidade.'))

    await events.type(quantity, '2')
    expect(quantity).not.toHaveAttribute('aria-invalid')
  })

  it('os botões − e + da linha mudam a quantidade entre 1 e o limite técnico', async () => {
    mockEditorApi()
    renderEditor()
    const events = userEvent.setup()
    await fillBasics(events)
    await addCardWithKeyboard(events, 'bolt', 'Lightning Bolt')

    const row = screen.getByLabelText('Quantidade de Lightning Bolt')
    const less = screen.getByRole('button', { name: 'Diminuir quantidade de Lightning Bolt' })
    const more = screen.getByRole('button', { name: 'Aumentar quantidade de Lightning Bolt' })
    expect(less).toBeDisabled()

    await events.click(more)
    await events.click(more)
    expect(row).toHaveValue(3)
    expect(screen.getByText('Deck 3/60 mín.')).toBeInTheDocument()

    await events.click(less)
    expect(row).toHaveValue(2)
    expect(less).toBeEnabled()

    await events.clear(row)
    await events.type(row, '250')
    expect(more).toBeDisabled()
  })
})
