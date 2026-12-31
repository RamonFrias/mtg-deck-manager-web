import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ConfirmEmailPage } from '@/pages/ConfirmEmailPage'
import { LoginPage } from '@/pages/LoginPage'
import { jsonResponse, mockApi, sentBody } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

const user = { id: '1', userName: 'Jace', email: 'jace@exemplo.com', emailConfirmed: true }
const loginFailed =
  'Nome de usuário ou senha inválidos. Depois de 5 tentativas erradas, a conta fica bloqueada por 5 minutos.'

function renderLogin(route = '/entrar') {
  return renderRoutes(
    [
      { path: '/entrar', element: <LoginPage /> },
      { path: '/confirmar-email', element: <ConfirmEmailPage /> },
      { path: '/', element: <p>Início</p> },
      { path: '/decks', element: <p>Meus decks</p> },
    ],
    { route },
  )
}

async function fillAndSubmit(userName = 'Jace', password = 'Senha#123') {
  const events = userEvent.setup()
  await events.type(await screen.findByLabelText('Nome de usuário'), userName)
  await events.type(screen.getByLabelText('Senha'), password)
  await events.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('LoginPage', () => {
  it('valida antes de chamar a API e põe o foco no primeiro campo com erro', async () => {
    const fetch = mockApi({ 'GET /api/auth/me': () => jsonResponse(401) })
    renderLogin()

    await userEvent.click(await screen.findByRole('button', { name: 'Entrar' }))

    const userName = screen.getByLabelText('Nome de usuário')
    expect(await screen.findByText('Informe o nome de usuário.')).toBeInTheDocument()
    expect(screen.getByText('Informe a senha.')).toBeInTheDocument()
    expect(userName).toHaveAttribute('aria-invalid', 'true')
    expect(userName).toHaveAccessibleDescription('Informe o nome de usuário.')
    expect(userName).toHaveFocus()
    expect(fetch).toHaveBeenCalledTimes(1) // só o /me
  })

  it('mostra o 401 da API como veio e leva o foco para o alerta', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/login': () =>
        jsonResponse(401, { status: 401, title: 'Não foi possível entrar.', detail: loginFailed }),
    })
    renderLogin()

    await fillAndSubmit('Jace', 'errada')

    const alert = await screen.findByRole('alert')
    await waitFor(() => expect(alert).toHaveTextContent(loginFailed))
    expect(alert).toHaveFocus()
  })

  it('leva o 400 da API para o campo certo', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/login': () =>
        jsonResponse(400, {
          status: 400,
          title: 'Dados de login inválidos.',
          errors: { password: ['Informe a senha.'] },
        }),
    })
    renderLogin()

    await fillAndSubmit()

    const password = screen.getByLabelText('Senha')
    await waitFor(() => expect(password).toHaveAccessibleDescription('Informe a senha.'))
    expect(password).toHaveAttribute('aria-invalid', 'true')
    expect(password).toHaveFocus()
  })

  it('no 429 mostra quanto tempo esperar', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/login': () =>
        jsonResponse(429, { status: 429, title: 'Too Many Requests' }, { 'Retry-After': '42' }),
    })
    renderLogin()

    await fillAndSubmit()

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Muitas tentativas em pouco tempo. Espere 42 segundos e tente de novo.',
      ),
    )
  })

  it('avisa quando o servidor não responde', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/login': () => Promise.reject(new TypeError('Failed to fetch')),
    })
    renderLogin()

    await fillAndSubmit()

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/Não foi possível falar com o servidor/),
    )
  })

  it('desabilita o botão enquanto envia', async () => {
    let answer: (response: Response) => void = () => {}
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/login': () => new Promise<Response>((resolve) => (answer = resolve)),
    })
    renderLogin()

    await fillAndSubmit()

    expect(await screen.findByRole('button', { name: 'Entrando...' })).toBeDisabled()
    answer(jsonResponse(401, { detail: loginFailed }))
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeEnabled()
  })

  it('entra, manda o que foi digitado e volta para a rota guardada no ?voltar=', async () => {
    let loggedIn = false
    let body: unknown
    mockApi({
      'GET /api/auth/me': () => (loggedIn ? jsonResponse(200, user) : jsonResponse(401)),
      'POST /api/auth/login': (init) => {
        body = sentBody(init)
        loggedIn = true
        return jsonResponse(200, user)
      },
    })
    const { router } = renderLogin('/entrar?voltar=%2Fdecks')

    await fillAndSubmit('  Jace  ', 'Senha#123')

    expect(await screen.findByText('Meus decks')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/decks')
    expect(body).toEqual({ userName: 'Jace', password: 'Senha#123' })
  })

  it('ignora um ?voltar= para outro site (open redirect) e vai para o início', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/login': () => jsonResponse(200, user),
    })
    const { router } = renderLogin('/entrar?voltar=%2F%2Fsite-malicioso.com')

    await fillAndSubmit()

    expect(await screen.findByText('Início')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('e-mail não confirmado (403) leva para a confirmação, oferecendo reenviar o código', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/login': () =>
        jsonResponse(403, {
          status: 403,
          title: 'Confirme seu e-mail para entrar.',
          code: 'email_not_confirmed',
        }),
    })
    const { router } = renderLogin('/entrar?voltar=%2Fdecks')

    await fillAndSubmit('  Jace  ')

    expect(await screen.findByRole('heading', { name: 'Confirmar e-mail' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Sua conta ainda não foi confirmada. Digite o código que enviamos para o seu e-mail ou peça um novo.',
      ),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/confirmar-email')
    expect(router.state.location.search).toBe('?voltar=%2Fdecks')
    expect(router.state.location.state).toEqual({ userName: 'Jace', reason: 'login' })
    expect(screen.getByRole('button', { name: 'Reenviar código' })).not.toHaveAttribute(
      'aria-disabled',
    )
  })

  it('outro 403 (sem o código de e-mail não confirmado) fica no login com o alerta', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/login': () => jsonResponse(403, { status: 403, title: 'Acesso negado.' }),
    })
    const { router } = renderLogin()

    await fillAndSubmit()

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Acesso negado.'))
    expect(router.state.location.pathname).toBe('/entrar')
  })

  it('quem já está logado vai direto para o destino', async () => {
    mockApi({ 'GET /api/auth/me': () => jsonResponse(200, user) })
    const { router } = renderLogin('/entrar?voltar=%2Fdecks')

    expect(await screen.findByText('Meus decks')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/decks')
  })
})
