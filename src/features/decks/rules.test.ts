import { describe, expect, it } from 'vitest'
import {
  allowedZones,
  copyLimitHint,
  copyProblems,
  countZones,
  zoneCounters,
} from '@/features/decks/rules'
import { formats } from '@/test/decks'

const [modern, commander, casual] = formats

describe('zoneCounters', () => {
  it('Modern: mínimo do deck e máximo do sideboard', () => {
    const counters = zoneCounters(modern, { main: 58, sideboard: 16, commander: 0 })
    expect(counters).toEqual([
      { zone: 'main', label: 'Deck', value: '58/60 mín.', over: false },
      { zone: 'sideboard', label: 'Sideboard', value: '16/15', over: true },
    ])
  })

  it('Commander: as 100 contam o comandante e não há sideboard', () => {
    const counters = zoneCounters(commander, { main: 100, sideboard: 0, commander: 1 })
    expect(counters).toEqual([
      { zone: 'main', label: 'Deck', value: '101/100', over: true },
      { zone: 'commander', label: 'Comandante', value: '1/1', over: false },
    ])
  })

  it('sideboard num formato sem sideboard aparece destacado', () => {
    const counters = zoneCounters(commander, { main: 99, sideboard: 2, commander: 1 })
    expect(counters.find((counter) => counter.zone === 'sideboard')).toEqual({
      zone: 'sideboard',
      label: 'Sideboard',
      value: '2/0',
      over: true,
    })
  })

  it('Casual: só os números, sem limite', () => {
    expect(
      zoneCounters(casual, { main: 7, sideboard: 3, commander: 0 }).map((c) => c.value),
    ).toEqual(['7', '3'])
  })
})

describe('copyProblems', () => {
  it('soma as zonas, ignora maiúsculas e terrenos básicos', () => {
    const problems = copyProblems(modern, [
      { name: 'Lightning Bolt', quantity: 3 },
      { name: 'lightning bolt', quantity: 2 },
      { name: 'Mountain', quantity: 20 },
      { name: 'Snow-Covered Mountain', quantity: 8 },
    ])
    expect([...problems.entries()]).toEqual([
      ['lightning bolt', 'Lightning Bolt: no máximo 4 cópias; tem 5.'],
    ])
  })

  it('Commander é singleton', () => {
    const problems = copyProblems(commander, [{ name: 'Sol Ring', quantity: 2 }])
    expect(problems.get('sol ring')).toBe(
      'Sol Ring: o Commander só aceita 1 cópia de cada carta (exceto terrenos básicos); tem 2.',
    )
  })

  it('formato sem limite de cópias não avisa', () => {
    expect(copyProblems(casual, [{ name: 'Sol Ring', quantity: 9 }]).size).toBe(0)
  })
})

describe('allowedZones e countZones', () => {
  it('zonas por formato', () => {
    expect(allowedZones(modern)).toEqual(['main', 'sideboard'])
    expect(allowedZones(commander)).toEqual(['main', 'commander'])
    expect(allowedZones(undefined)).toEqual(['main', 'sideboard'])
  })

  it('quantidade vazia (NaN) conta 0', () => {
    expect(
      countZones([
        { quantity: Number.NaN, zone: 'main' },
        { quantity: 4, zone: 'main' },
        { quantity: 2, zone: 'sideboard' },
      ]),
    ).toEqual({ main: 4, sideboard: 2, commander: 0 })
  })
})

describe('copyLimitHint', () => {
  it('dica do limite de cópias por formato', () => {
    expect(copyLimitHint(modern)).toBe('Até 4 cópias; terrenos básicos sem limite.')
    expect(copyLimitHint(commander)).toBe('1 cópia por carta; terrenos básicos sem limite.')
    expect(copyLimitHint(casual)).toBe('Sem limite de cópias.')
    expect(copyLimitHint({ ...modern, maxCopies: 1 })).toBe(
      'Até 1 cópia; terrenos básicos sem limite.',
    )
  })

  it('sem formato escolhido, sem dica', () => {
    expect(copyLimitHint(undefined)).toBeNull()
  })
})
