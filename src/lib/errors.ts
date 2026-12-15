import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '@/lib/api'

// Mensagens de erro das chamadas à API para a tela. Quem decide as regras é a API; aqui só se escolhe onde e
// como mostrar o que ela respondeu.

export const NETWORK_ERROR_MESSAGE =
  'Não foi possível falar com o servidor. Verifique sua conexão e tente de novo.'
export const SERVER_ERROR_MESSAGE = 'Algo deu errado no servidor. Tente de novo em instantes.'
const FALLBACK_MESSAGE = 'Não foi possível concluir. Tente de novo.'

/** 429: o limite de requisições da API (por IP) estourou. */
export function tooManyRequestsMessage(retryAfterSeconds: number | null): string {
  if (retryAfterSeconds === null || retryAfterSeconds <= 0) {
    return 'Muitas tentativas em pouco tempo. Espere um minuto e tente de novo.'
  }
  const unit = retryAfterSeconds === 1 ? 'segundo' : 'segundos'
  return `Muitas tentativas em pouco tempo. Espere ${retryAfterSeconds} ${unit} e tente de novo.`
}

/** Mensagem geral (fora dos campos) para um erro de chamada à API. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return NETWORK_ERROR_MESSAGE
  if (error.status === 429) return tooManyRequestsMessage(error.retryAfterSeconds)
  // O título padrão do ASP.NET para 5xx vem em inglês e não ajuda quem está usando o app.
  if (error.status >= 500) return SERVER_ERROR_MESSAGE
  return error.problem?.detail ?? error.problem?.title ?? FALLBACK_MESSAGE
}

export interface AppliedApiError {
  /** O que não coube em nenhum campo, para mostrar no alerta do formulário (null se tudo coube). */
  message: string | null
  /** Se algum campo recebeu erro (e o foco). */
  fieldFocused: boolean
}

/** Chave de erro da API no caminho do React Hook Form: "cards[2].name" vira "cards.2.name". */
export function toFieldPath(key: string): string {
  return key.replace(/\[(\d+)\]/g, '.$1')
}

/**
 * Leva o erro da API para o formulário: `errors.<campo>` dos campos conhecidos vai para o campo (setError, com
 * foco no primeiro, na ordem de `fields`) e o resto vira mensagem geral. Campos de lista vêm como
 * "cards[2].name" e casam com "cards.2.name".
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): AppliedApiError {
  const hasFieldErrors = error instanceof ApiError && error.status < 500 && error.status !== 429
  const errors = hasFieldErrors ? error.problem?.errors : undefined
  if (!errors) {
    return { message: errorMessage(error), fieldFocused: false }
  }

  const fieldOf = (key: string) => {
    const path = toFieldPath(key).toLowerCase()
    return fields.find((field) => field.toLowerCase() === path)
  }
  let fieldFocused = false
  for (const field of fields) {
    const messages = Object.entries(errors).find(([key]) => fieldOf(key) === field)?.[1] ?? []
    if (messages.length === 0) continue
    setError(field, { type: 'server', message: messages.join(' ') }, { shouldFocus: !fieldFocused })
    fieldFocused = true
  }

  const leftovers = Object.entries(errors)
    .filter(([key]) => fieldOf(key) === undefined)
    .flatMap(([, messages]) => messages)
  if (leftovers.length > 0) return { message: leftovers.join(' '), fieldFocused }
  return { message: fieldFocused ? null : errorMessage(error), fieldFocused }
}

/** Estado do alerta geral de um formulário (FormAlert). */
export interface AlertState {
  message: string | null
  focus: boolean
}

export const NO_ALERT: AlertState = { message: null, focus: false }
