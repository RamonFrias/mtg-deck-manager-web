// Cliente HTTP do app. Sempre na mesma origem (/api), com o cookie de login junto.
// Erros da API chegam no formato ProblemDetails (RFC 9457) e viram ApiError.

export interface ProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  errors?: Record<string, string[]>
  /** Extensões do ProblemDetails (ex.: `ruleErrors` e `warnings` no 422 dos decks). */
  [extension: string]: unknown
}

export class ApiError extends Error {
  readonly status: number
  readonly problem: ProblemDetails | null
  /** Segundos do cabeçalho Retry-After (429), ou null se a API não mandou. */
  readonly retryAfterSeconds: number | null

  constructor(
    status: number,
    problem: ProblemDetails | null,
    retryAfterSeconds: number | null = null,
  ) {
    super(problem?.detail ?? problem?.title ?? `Erro ${status} ao chamar a API`)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
    this.retryAfterSeconds = retryAfterSeconds
  }
}

/** Retry-After vem em segundos ("30") ou como data HTTP; devolve os segundos que faltam. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | null {
  if (value === null) return null
  const text = value.trim()
  if (/^\d+$/.test(text)) return Number(text)
  const date = Date.parse(text)
  return Number.isNaN(date) ? null : Math.max(0, Math.ceil((date - now) / 1000))
}

interface RequestOptions {
  body?: unknown
  signal?: AbortSignal
  /** "text" para rotas que devolvem text/plain (ex.: exportar o deck). */
  responseType?: 'json' | 'text'
}

async function request<T>(
  method: string,
  path: string,
  { body, signal, responseType = 'json' }: RequestOptions = {},
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })

  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as ProblemDetails | null
    throw new ApiError(
      response.status,
      problem,
      parseRetryAfter(response.headers.get('Retry-After')),
    )
  }
  if (response.status === 204) return undefined as T
  const text = await response.text()
  if (responseType === 'text') return text as T
  // Resposta sem corpo fora do 204 (ex.: o 202 do reenvio do código) vira undefined.
  return (text === '' ? undefined : JSON.parse(text)) as T
}

interface GetOptions {
  /** Cancela a chamada (o TanStack Query passa um quando a busca muda ou a tela sai). */
  signal?: AbortSignal
}

export const api = {
  get: <T>(path: string, options: GetOptions = {}) => request<T>('GET', path, options),
  /** GET de rota que devolve text/plain. */
  getText: (path: string, options: GetOptions = {}) =>
    request<string>('GET', path, { ...options, responseType: 'text' }),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
}

/** Query string só com os parâmetros preenchidos ("?a=1&b=2", ou vazio). */
export function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}
