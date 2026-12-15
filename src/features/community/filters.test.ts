import { describe, expect, it } from 'vitest'
import { filtersFromParams, normalizeColors, paramsFromFilters } from '@/features/community/filters'

describe('filtros da comunidade na URL', () => {
  it('ignora valores inválidos da URL', () => {
    expect(
      filtersFromParams(new URLSearchParams('formato=historic&cores=xyz&busca=%20%20&pagina=-3')),
    ).toEqual({ format: undefined, colors: undefined, q: undefined, owner: undefined, page: 1 })
  })

  it.each([
    ['ru', 'UR'],
    ['GGw', 'WG'],
    ['c', 'C'],
    ['CU', 'U'],
  ])('cores %s viram %s', (value, expected) => {
    expect(normalizeColors(value)).toBe(expected)
  })

  it('não põe a página 1 nem filtro vazio na URL', () => {
    expect(paramsFromFilters({ format: 'modern', page: 1 }).toString()).toBe('formato=modern')
    expect(paramsFromFilters({ colors: 'C', page: 3 }).toString()).toBe('cores=C&pagina=3')
  })
})
