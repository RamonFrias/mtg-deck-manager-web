import { vi } from 'vitest'

type Handler = (init: RequestInit | undefined) => Response | Promise<Response>

/** Resposta JSON (ou sem corpo, se `body` for undefined) para os mocks de fetch. */
export function jsonResponse(status: number, body?: unknown, headers: Record<string, string> = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

/**
 * Mocka o fetch por rota: as chaves são "MÉTODO /api/caminho" (ex.: "POST /api/auth/login").
 * Chamada sem rota mockada falha o teste, para nada escapar sem ser visto.
 */
export function mockApi(routes: Record<string, Handler>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url =
      typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
    const key = `${init?.method ?? 'GET'} ${url}`
    const handler = routes[key]
    if (!handler) throw new Error(`fetch sem mock: ${key}`)
    return handler(init)
  })
}

/** O corpo JSON enviado numa chamada mockada. */
export function sentBody(init: RequestInit | undefined): unknown {
  return typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
}
