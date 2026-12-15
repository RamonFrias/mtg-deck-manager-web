import { vi } from 'vitest'

type Handler = (init: RequestInit | undefined, url: URL) => Response | Promise<Response>

/** Resposta JSON (ou sem corpo, se `body` for undefined) para os mocks de fetch. */
export function jsonResponse(status: number, body?: unknown, headers: Record<string, string> = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

/** Resposta em texto puro (ex.: a exportação do deck). */
export function textResponse(status: number, body: string) {
  return new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}

/**
 * Mocka o fetch por rota: as chaves são "MÉTODO /api/caminho" (ex.: "POST /api/auth/login"). Com query
 * string, vale primeiro a chave exata ("GET /api/x?a=1") e depois só o caminho ("GET /api/x"); o handler
 * recebe a URL para conferir os parâmetros. Chamada sem rota mockada falha o teste, para nada escapar sem
 * ser visto.
 */
export function mockApi(routes: Record<string, Handler>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(raw, 'http://localhost')
    const method = init?.method ?? 'GET'
    const key = `${method} ${url.pathname}${url.search}`
    const handler = routes[key] ?? routes[`${method} ${url.pathname}`]
    if (!handler) throw new Error(`fetch sem mock: ${key}`)
    return handler(init, url)
  })
}

/** O corpo JSON enviado numa chamada mockada. */
export function sentBody(init: RequestInit | undefined): unknown {
  return typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
}
