import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/lib/api'
import { applyApiError, toFieldPath } from '@/lib/errors'

describe('toFieldPath', () => {
  it.each([
    ['cards[2].name', 'cards.2.name'],
    ['cards[10].quantity', 'cards.10.quantity'],
    ['name', 'name'],
  ])('%s vira %s', (key, path) => {
    expect(toFieldPath(key)).toBe(path)
  })
})

describe('applyApiError', () => {
  it('leva o erro de um item da lista para o campo dele e o resto para a mensagem geral', () => {
    const setError = vi.fn()
    const error = new ApiError(400, {
      errors: {
        'cards[1].name': ['Carta não encontrada: Xyz.'],
        cards: ['O deck pode ter no máximo 250 linhas de cartas.'],
      },
    })

    const result = applyApiError(error, setError, ['name', 'cards.0.name', 'cards.1.name'])

    expect(setError).toHaveBeenCalledWith(
      'cards.1.name',
      { type: 'server', message: 'Carta não encontrada: Xyz.' },
      { shouldFocus: true },
    )
    expect(result).toEqual({
      message: 'O deck pode ter no máximo 250 linhas de cartas.',
      fieldFocused: true,
    })
  })
})
