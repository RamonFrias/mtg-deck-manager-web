import { describe, expect, it } from 'vitest'
import { loginPathFor, readConfirmEmailState, safeReturnPath } from '@/features/auth/redirect'

describe('safeReturnPath', () => {
  it.each(['/decks', '/decks/42?aba=cartas', '/'])('aceita o caminho interno %s', (path) => {
    expect(safeReturnPath(path)).toBe(path)
  })

  it.each([
    ['vazio', null],
    ['URL absoluta', 'https://site-malicioso.com'],
    ['URL sem protocolo', '//site-malicioso.com'],
    ['barra invertida', '/\\site-malicioso.com'],
    ['tab no meio', '/\t/site-malicioso.com'],
    ['quebra de linha', '/\n/site-malicioso.com'],
    ['javascript:', 'javascript:alert(1)'],
    ['caminho relativo', 'decks'],
    ['a própria tela de login', '/entrar'],
    ['a tela de cadastro', '/cadastro'],
    ['a tela de confirmar o e-mail', '/confirmar-email'],
  ])('troca %s pelo início', (_, value) => {
    expect(safeReturnPath(value)).toBe('/')
  })
})

describe('loginPathFor', () => {
  it('guarda o caminho de volta no ?voltar=', () => {
    expect(loginPathFor('/decks/42')).toBe('/entrar?voltar=%2Fdecks%2F42')
  })

  it('não põe ?voltar= para o início nem para caminho externo', () => {
    expect(loginPathFor('/')).toBe('/entrar')
    expect(loginPathFor('//site-malicioso.com')).toBe('/entrar')
  })
})

describe('readConfirmEmailState', () => {
  it('lê o usuário e de onde veio', () => {
    expect(readConfirmEmailState({ userName: 'Jace', reason: 'registered' })).toEqual({
      userName: 'Jace',
      reason: 'registered',
    })
  })

  it.each([
    ['vazio', null],
    ['texto', 'Jace'],
    ['sem nome', { reason: 'login' }],
    ['nome em branco', { userName: '  ', reason: 'login' }],
    ['motivo desconhecido', { userName: 'Jace', reason: 'outro' }],
  ])('ignora state %s', (_, state) => {
    expect(readConfirmEmailState(state)).toBeNull()
  })
})
