import { ApiError, api } from '@/lib/api'

// Contrato de /api/auth (AuthEndpoints da API, ADRs 0003, 0007 e 0008 de lá).
// A sessão é o cookie HttpOnly que a API grava: nada de token aqui.
// A conta só entra depois de confirmar o e-mail com o código de 6 números que a API manda.

export interface User {
  id: string
  userName: string
  email: string
  emailConfirmed: boolean
}

export interface LoginRequest {
  userName: string
  password: string
}

export interface RegisterRequest {
  userName: string
  email: string
  password: string
}

export interface ConfirmEmailRequest {
  userName: string
  code: string
}

export interface ResendConfirmationRequest {
  userName: string
}

/** `code` do 403 do login quando a senha está certa, mas o e-mail ainda não foi confirmado. */
export const EMAIL_NOT_CONFIRMED_CODE = 'email_not_confirmed'

/** O login recusou porque o e-mail ainda não foi confirmado. */
export function isEmailNotConfirmed(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 403 &&
    error.problem?.code === EMAIL_NOT_CONFIRMED_CODE
  )
}

export const authApi = {
  /** O usuário logado, ou null sem sessão (a API responde 401, que aqui não é erro). */
  me: async (): Promise<User | null> => {
    try {
      return await api.get<User>('/auth/me')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
  /** E-mail não confirmado: 403 com `code: "email_not_confirmed"` (`isEmailNotConfirmed`). */
  login: (body: LoginRequest) => api.post<User>('/auth/login', body),
  /** Cria a conta SEM sessão (emailConfirmed false) e manda o código para o e-mail. */
  register: (body: RegisterRequest) => api.post<User>('/auth/register', body),
  /** Confirma o e-mail com o código e já entra (a API grava o cookie). Código errado: 400 em errors.code. */
  confirmEmail: (body: ConfirmEmailRequest) => api.post<User>('/auth/confirm-email', body),
  /**
   * Pede outro código. A API responde 202 sempre (não diz se a conta existe) e só reenvia 60 s depois do
   * último envio; passar do limite de requisições dá 429.
   */
  resendConfirmation: (body: ResendConfirmationRequest) =>
    api.post<void>('/auth/confirm-email/resend', body),
  logout: () => api.post<void>('/auth/logout'),
}
