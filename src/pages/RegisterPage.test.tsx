import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { currentUserKey } from '@/features/auth/queries'
import { ConfirmEmailPage } from '@/pages/ConfirmEmailPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { jsonResponse, mockApi, sentBody } from '@/test/fetch'
import { renderRoutes } from '@/test/render'

const user = { id: '1', userName: 'Jace', email: 'jace@exemplo.com', emailConfirmed: false }

function renderRegister(route = '/cadastro') {
  return renderRoutes(
    [
      { path: '/cadastro', element: <RegisterPage /> },
      { path: '/confirmar-email', element: <ConfirmEmailPage /> },
      { path: '/', element: <p>Início</p> },
    ],
    { route },
  )
}

async function fillAndSubmit({
  userName = 'Jace',
  email = 'jace@exemplo.com',
  password = 'Senha#123',
} = {}) {
  const events = userEvent.setup()
  await events.type(await screen.findByLabelText('Nome de usuário'), userName)
  await events.type(screen.getByLabelText('E-mail'), email)
  await events.type(screen.getByLabelText('Senha'), password)
  await events.click(screen.getByRole('button', { name: 'Criar conta' }))
}

describe('RegisterPage', () => {
  it('mostra a regra da senha no próprio campo, sem chamar a API', async () => {
    const fetch = mockApi({ 'GET /api/auth/me': () => jsonResponse(401) })
    renderRegister()

    await fillAndSubmit({ password: 'senha123' })

    const password = screen.getByLabelText('Senha')
    await waitFor(() => expect(password).toHaveAttribute('aria-invalid', 'true'))
    expect(password).toHaveAccessibleDescription(
      expect.stringContaining('A senha precisa ter pelo menos uma letra maiúscula.'),
    )
    expect(password).toHaveFocus()
    expect(fetch).toHaveBeenCalledTimes(1) // só o /me
  })

  it('leva o 400 da API para o campo certo', async () => {
    const invisible = 'O nome de usuário não pode ter caracteres invisíveis ou de controle.'
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/register': () =>
        jsonResponse(400, {
          status: 400,
          title: 'Dados de cadastro inválidos.',
          errors: { userName: [invisible] },
        }),
    })
    renderRegister()

    await fillAndSubmit()

    const userName = screen.getByLabelText('Nome de usuário')
    await waitFor(() => expect(userName).toHaveAttribute('aria-invalid', 'true'))
    expect(userName).toHaveAccessibleDescription(expect.stringContaining(invisible))
    expect(userName).toHaveFocus()
  })

  it('no 409 marca o nome e o e-mail já em uso', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/register': () =>
        jsonResponse(409, {
          status: 409,
          title: 'Nome de usuário ou e-mail já em uso.',
          errors: {
            userName: ['O nome de usuário Jace já está em uso.'],
            email: ['O e-mail jace@exemplo.com já está em uso.'],
          },
        }),
    })
    renderRegister()

    await fillAndSubmit()

    expect(await screen.findByText('O nome de usuário Jace já está em uso.')).toBeInTheDocument()
    expect(screen.getByText('O e-mail jace@exemplo.com já está em uso.')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Nome de usuário')).toHaveFocus()
  })

  it('no 409 sem campo mostra o título da API no alerta', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/register': () =>
        jsonResponse(409, { status: 409, title: 'Nome de usuário ou e-mail já em uso.' }),
    })
    renderRegister()

    await fillAndSubmit()

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Nome de usuário ou e-mail já em uso.'),
    )
  })

  it('no 429 sem Retry-After pede para esperar um minuto', async () => {
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/register': () => jsonResponse(429),
    })
    renderRegister()

    await fillAndSubmit()

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Muitas tentativas em pouco tempo. Espere um minuto e tente de novo.',
      ),
    )
  })

  it('cadastra sem entrar e vai para a confirmação do e-mail, guardando o ?voltar=', async () => {
    let body: unknown
    mockApi({
      'GET /api/auth/me': () => jsonResponse(401),
      'POST /api/auth/register': (init) => {
        body = sentBody(init)
        return jsonResponse(201, user)
      },
    })
    const { router, client } = renderRegister('/cadastro?voltar=%2Fdecks%2Fnovo')

    await fillAndSubmit()

    expect(await screen.findByRole('heading', { name: 'Confirmar e-mail' })).toBeInTheDocument()
    expect(screen.getByText('Enviamos um código para o seu e-mail.')).toBeInTheDocument()
    expect(screen.getByText('Jace')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/confirmar-email')
    expect(router.state.location.search).toBe('?voltar=%2Fdecks%2Fnovo')
    expect(router.state.location.state).toEqual({ userName: 'Jace', reason: 'registered' })
    expect(body).toEqual({ userName: 'Jace', email: 'jace@exemplo.com', password: 'Senha#123' })
    // Sem sessão até confirmar o e-mail.
    expect(client.getQueryData(currentUserKey)).toBeNull()
    // O código acabou de ir: o reenvio já começa esperando.
    const resend = screen.getByRole('button', { name: 'Reenviar código' })
    expect(resend).toHaveAttribute('aria-disabled', 'true')
    expect(resend).toHaveAccessibleDescription(/^Você pode pedir outro código em \d+ segundos\.$/)
  })
})
