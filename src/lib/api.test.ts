import { describe, expect, it } from 'vitest'
import { api } from '@/lib/api'
import { jsonResponse, mockApi } from '@/test/fetch'

describe('api', () => {
  it('resposta sem corpo fora do 204 (ex.: 202) vira undefined', async () => {
    mockApi({ 'POST /api/auth/confirm-email/resend': () => jsonResponse(202) })

    await expect(api.post('/auth/confirm-email/resend', { userName: 'Jace' })).resolves.toBe(
      undefined,
    )
  })

  it('resposta com corpo vira o JSON', async () => {
    mockApi({ 'GET /api/formats': () => jsonResponse(200, [{ format: 'modern' }]) })

    await expect(api.get('/formats')).resolves.toEqual([{ format: 'modern' }])
  })
})
