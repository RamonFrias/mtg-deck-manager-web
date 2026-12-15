// Caminhos das telas de conta e o "voltar para" depois do login.

export const LOGIN_PATH = '/entrar'
export const REGISTER_PATH = '/cadastro'
export const CONFIRM_EMAIL_PATH = '/confirmar-email'
export const RETURN_PARAM = 'voltar'

const AUTH_PATHS = [LOGIN_PATH, REGISTER_PATH, CONFIRM_EMAIL_PATH]

/**
 * Só aceita um caminho interno do app ("/decks/1"). Qualquer outra coisa vira `fallback`, para o
 * `?voltar=` não virar open redirect: "//site.com" e "/\site.com" (o navegador lê a barra invertida como
 * barra) apontam para outro site, e tab ou quebra de linha somem no meio da URL ("/<tab>/site.com").
 */
export function safeReturnPath(value: string | null | undefined, fallback = '/'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return fallback
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0
    if (code <= 0x20 || code === 0x7f || char === '\\') return fallback
  }

  // Segunda barreira: resolvido contra a origem atual, o caminho tem de continuar na mesma origem.
  const url = new URL(value, window.location.origin)
  if (url.origin !== window.location.origin) return fallback
  if (AUTH_PATHS.includes(url.pathname)) return fallback
  return value
}

/** /entrar com o caminho de volta (só o path: nada de query string, que pode ter dado da tela). */
export function loginPathFor(returnTo: string): string {
  const path = safeReturnPath(returnTo, '')
  if (!path || path === '/') return LOGIN_PATH
  return `${LOGIN_PATH}?${new URLSearchParams({ [RETURN_PARAM]: path })}`
}

/** Leva o `?voltar=` de uma tela de conta para a outra (do login para o cadastro e vice-versa). */
export function withReturnParam(path: string, returnTo: string): string {
  return returnTo === '/' ? path : `${path}?${new URLSearchParams({ [RETURN_PARAM]: returnTo })}`
}

/**
 * O que as telas de conta passam para a de confirmar o e-mail, no `state` da navegação (não na URL): para
 * qual usuário é e de onde veio (`registered`: o cadastro acabou de mandar o código; `login`: a conta
 * tentou entrar sem ter confirmado).
 */
export interface ConfirmEmailState {
  userName: string
  reason: 'registered' | 'login'
}

/** Lê o `state` da navegação para a tela de confirmação; qualquer outra coisa vira null. */
export function readConfirmEmailState(state: unknown): ConfirmEmailState | null {
  if (typeof state !== 'object' || state === null) return null
  const { userName, reason } = state as Partial<Record<keyof ConfirmEmailState, unknown>>
  if (typeof userName !== 'string' || userName.trim() === '') return null
  if (reason !== 'registered' && reason !== 'login') return null
  return { userName, reason }
}
