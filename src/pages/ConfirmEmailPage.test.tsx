import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RESEND_SENT_MESSAGE } from '@/features/auth/components/ConfirmEmailForm'
import { currentUserKey } from '@/features/auth/queries'
import type { ConfirmEmailState } from '@/features/auth/redirect'
import { ConfirmEmailPage } from '@/pages/ConfirmEmailPage'
import { jsonResponse, mockApi, sentBody } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

const confirmed = { id: '1', userName: 'Jace', email: 'jace@exemplo.com', emailConfirmed: true }
const invalidCode = 'Código inválido ou expirado. Peça um novo código.'

function renderConfirm({
  search = '',
  state,
}: { search?: string; state?: ConfirmEmailState } = {}) {
  return renderRoutes(
    [
      { path: '/confirmar-email', element: <ConfirmEmailPage /> },
      { path: '/decks', element: <p>Meus decks</p> },
      { path: '/decks/novo', element: <p>Novo deck</p> },
    ],
    { route: { pathname: '/confirmar-email', search, state } },
  )
}

/**
 * /me sem sessão até a confirmação dar certo; depois, o usuário confirmado. `sent.confirm` guarda o corpo
 * do último POST de confirmação.
 */
function mockConfirmApi(routes: Parameters<typeof mockApi>[0] = {}) {
  let session = false
  const sent: { confirm?: unknown } = {}
  const fetch = mockApi({
    'GET /api/auth/me': () => (session ? jsonResponse(200, confirmed) : jsonResponse(401)),
    'POST /api/auth/confirm-email': (init) => {
      sent.confirm = sentBody(init)
      session = true
      return jsonResponse(200, confirmed)
    },
    ...routes,
  })
  return { fetch, sent }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('ConfirmEmailPage', () => {
  it('confirma com o código, entra e vai para o ?voltar=', async () => {
    const { sent } = mockConfirmApi()
    const { router, client } = renderConfirm({
      search: '?voltar=%2Fdecks%2Fnovo',
      state: { userName: 'Jace', reason: 'login' },
    })
    // Buscado sem sessão (ex.: um deck público com isOwner false): tem de ficar velho ao entrar.
    client.setQueryData(['decks', 'd1'], { isOwner: false })
    const events = userEvent.setup()

    expect(await screen.findByText('Jace')).toBeInTheDocument()
    expect(screen.queryByLabelText('Nome de usuário')).not.toBeInTheDocument()
    await events.type(screen.getByLabelText('Código'), '123456')
    await events.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Novo deck')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/decks/novo')
    expect(sent.confirm).toEqual({ userName: 'Jace', code: '123456' })
    expect(client.getQueryData(currentUserKey)).toEqual(confirmed)
    expect(client.getQueryState(['decks', 'd1'])?.isInvalidated).toBe(true)
  })

  it('sem o usuário na navegação, pede o nome e vai para os decks', async () => {
    const { sent } = mockConfirmApi()
    const { router } = renderConfirm()
    const events = userEvent.setup()

    await events.type(await screen.findByLabelText('Nome de usuário'), ' Jace ')
    await events.type(screen.getByLabelText('Código'), '654321')
    await events.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Meus decks')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/decks')
    expect(sent.confirm).toEqual({ userName: 'Jace', code: '654321' })
  })

  it('ignora um ?voltar= para outro site e vai para os decks', async () => {
    mockConfirmApi()
    const { router } = renderConfirm({
      search: '?voltar=%2F%2Fsite-malicioso.com',
      state: { userName: 'Jace', reason: 'login' },
    })
    const events = userEvent.setup()

    await events.type(await screen.findByLabelText('Código'), '123456')
    await events.click(screen.getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Meus decks')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/decks')
  })

  it('mostra o código errado da API no campo', async () => {
    mockConfirmApi({
      'POST /api/auth/confirm-email': () =>
        jsonResponse(400, {
          status: 400,
          title: 'Não foi possível confirmar o e-mail.',
          errors: { code: [invalidCode] },
        }),
    })
    const { client } = renderConfirm({ state: { userName: 'Jace', reason: 'login' } })
    const events = userEvent.setup()

    const code = await screen.findByLabelText('Código')
    await events.type(code, '000000')
    await events.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(code).toHaveAttribute('aria-invalid', 'true'))
    expect(code).toHaveAccessibleDescription(expect.stringContaining(invalidCode))
    expect(code).toHaveFocus()
    expect(client.getQueryData(currentUserKey)).toBeNull()
  })

  it('aceita só números, até 6, e valida antes de chamar a API', async () => {
    const { fetch } = mockConfirmApi()
    renderConfirm({ state: { userName: 'Jace', reason: 'login' } })
    const events = userEvent.setup()

    const code = await screen.findByLabelText('Código')
    expect(code).toHaveAttribute('inputmode', 'numeric')
    expect(code).toHaveAttribute('autocomplete', 'one-time-code')

    await events.type(code, '12a 3')
    expect(code).toHaveValue('123')
    await events.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(code).toHaveAttribute('aria-invalid', 'true'))
    expect(code).toHaveAccessibleDescription(
      expect.stringContaining('O código tem 6 números. Confira no seu e-mail.'),
    )
    expect(fetch).not.toHaveBeenCalledWith('/api/auth/confirm-email', expect.anything())

    await events.type(code, '4567')
    expect(code).toHaveValue('123456')

    // Colado com espaço ou traço: fica só com os 6 números.
    await events.clear(code)
    await events.click(code)
    await events.paste('123 456')
    expect(code).toHaveValue('123456')
    await events.clear(code)
    await events.paste('987-654')
    expect(code).toHaveValue('987654')
  })

  it('reenvia o código, avisa sem dizer se a conta existe e espera 60 s para pedir de novo', async () => {
    // Só o relógio da contagem é falso; o setTimeout de verdade segue para o user-event e o findBy.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    let resendBody: unknown
    const { fetch } = mockConfirmApi({
      'POST /api/auth/confirm-email/resend': (init) => {
        resendBody = sentBody(init)
        return jsonResponse(202)
      },
    })
    renderConfirm({ state: { userName: 'Jace', reason: 'login' } })
    const events = userEvent.setup()
    const resendCalls = () =>
      fetch.mock.calls.filter(([url]) => url === '/api/auth/confirm-email/resend').length

    // Vindo do login, pode pedir outro código na hora.
    const resend = await screen.findByRole('button', { name: 'Reenviar código' })
    expect(resend).not.toHaveAttribute('aria-disabled')
    await events.click(resend)

    expect(await screen.findByRole('status')).toHaveTextContent(RESEND_SENT_MESSAGE)
    expect(resendBody).toEqual({ userName: 'Jace' })
    expect(resend).toHaveAttribute('aria-disabled', 'true')
    expect(resend).toHaveAccessibleDescription('Você pode pedir outro código em 60 segundos.')
    // A contagem não fica numa região viva (não anuncia cada segundo).
    expect(
      screen.getByText(/Você pode pedir outro código/).closest('[aria-live],[role]'),
    ).toBeNull()

    await events.click(resend)
    expect(resendCalls()).toBe(1)

    act(() => vi.advanceTimersByTime(59_000))
    expect(resend).toHaveAccessibleDescription('Você pode pedir outro código em 1 segundo.')
    act(() => vi.advanceTimersByTime(1_000))
    expect(resend).not.toHaveAttribute('aria-disabled')
    expect(resend).not.toHaveAccessibleDescription()

    await events.click(resend)
    await waitFor(() => expect(resendCalls()).toBe(2))
  })

  it('no 429 do reenvio mostra quanto esperar e conta esse tempo', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
    mockConfirmApi({
      'POST /api/auth/confirm-email/resend': () =>
        jsonResponse(429, { status: 429 }, { 'Retry-After': '30' }),
    })
    renderConfirm({ state: { userName: 'Jace', reason: 'login' } })
    const events = userEvent.setup()

    const resend = await screen.findByRole('button', { name: 'Reenviar código' })
    await events.click(resend)

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Muitas tentativas em pouco tempo. Espere 30 segundos e tente de novo.',
      ),
    )
    expect(resend).toHaveAttribute('aria-disabled', 'true')
    expect(resend).toHaveAccessibleDescription('Você pode pedir outro código em 30 segundos.')
    expect(screen.queryByText(RESEND_SENT_MESSAGE)).not.toBeInTheDocument()
  })

  it('para reenviar sem o usuário na navegação, pede o nome de usuário antes', async () => {
    const { fetch } = mockConfirmApi()
    renderConfirm()
    const events = userEvent.setup()

    await events.click(await screen.findByRole('button', { name: 'Reenviar código' }))

    const userName = screen.getByLabelText('Nome de usuário')
    await waitFor(() => expect(userName).toHaveAccessibleDescription('Informe o nome de usuário.'))
    expect(userName).toHaveFocus()
    expect(screen.getByLabelText('Código')).not.toHaveAttribute('aria-invalid')
    expect(fetch).not.toHaveBeenCalledWith('/api/auth/confirm-email/resend', expect.anything())
  })

  it('quem já está logado vai direto para o destino', async () => {
    mockApi({ 'GET /api/auth/me': () => jsonResponse(200, confirmed) })
    const { router } = renderConfirm({ search: '?voltar=%2Fdecks%2Fnovo' })

    expect(await screen.findByText('Novo deck')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/decks/novo')
  })
})
