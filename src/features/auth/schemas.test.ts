import { describe, expect, it } from 'vitest'
import {
  confirmEmailSchema,
  loginSchema,
  onlyCodeDigits,
  registerSchema,
} from '@/features/auth/schemas'

const valid = { userName: 'Jace', email: 'jace@exemplo.com', password: 'Senha#123' }

function messagesOf(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues.map((issue) => issue.message) ?? []
}

describe('registerSchema', () => {
  it('aceita um cadastro válido e tira os espaços das pontas do nome e do e-mail', () => {
    const result = registerSchema.safeParse({
      ...valid,
      userName: '  Jace Beleren  ',
      email: ' jace@exemplo.com ',
    })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ ...valid, userName: 'Jace Beleren' })
  })

  it('pede os três campos quando estão vazios', () => {
    const result = registerSchema.safeParse({ userName: '   ', email: '', password: '' })

    expect(messagesOf(result)).toEqual(
      expect.arrayContaining([
        'Informe o nome de usuário.',
        'Informe o e-mail.',
        'A senha precisa ter pelo menos 8 caracteres.',
      ]),
    )
  })

  it('conta o emoji como 1 caractere no limite de 50 do nome', () => {
    expect(registerSchema.safeParse({ ...valid, userName: '🐉'.repeat(50) }).success).toBe(true)
    expect(messagesOf(registerSchema.safeParse({ ...valid, userName: 'a'.repeat(51) }))).toEqual([
      'O nome de usuário pode ter no máximo 50 caracteres.',
    ])
  })

  it('recusa e-mail inválido', () => {
    expect(messagesOf(registerSchema.safeParse({ ...valid, email: 'jace' }))).toEqual([
      'Informe um e-mail válido.',
    ])
  })

  it.each([
    ['sem maiúscula', 'senha#123', 'A senha precisa ter pelo menos uma letra maiúscula.'],
    ['sem minúscula', 'SENHA#123', 'A senha precisa ter pelo menos uma letra minúscula.'],
    ['sem número', 'Senha#abc', 'A senha precisa ter pelo menos um número.'],
    [
      'sem caractere especial',
      'Senha1234',
      'A senha precisa ter pelo menos um caractere especial (por exemplo: ! @ # $ %).',
    ],
    [
      'com mais de 128 caracteres',
      `Aa1!${'x'.repeat(125)}`,
      'A senha pode ter no máximo 128 caracteres.',
    ],
  ])('recusa senha %s', (_, password, message) => {
    expect(messagesOf(registerSchema.safeParse({ ...valid, password }))).toEqual([message])
  })

  it('usa as categorias do Unicode: "Ç" é maiúscula e "ç" não é caractere especial', () => {
    expect(registerSchema.safeParse({ ...valid, password: 'çaçamba#1Ç' }).success).toBe(true)
    expect(messagesOf(registerSchema.safeParse({ ...valid, password: 'Çaçamba12' }))).toEqual([
      'A senha precisa ter pelo menos um caractere especial (por exemplo: ! @ # $ %).',
    ])
  })
})

describe('loginSchema', () => {
  it('só exige nome e senha preenchidos, sem as regras de formato do cadastro', () => {
    expect(loginSchema.safeParse({ userName: 'Jace', password: 'x' }).success).toBe(true)
    expect(messagesOf(loginSchema.safeParse({ userName: ' ', password: '' }))).toEqual([
      'Informe o nome de usuário.',
      'Informe a senha.',
    ])
  })
})

describe('confirmEmailSchema', () => {
  it('aceita 6 números e tira os espaços das pontas', () => {
    expect(confirmEmailSchema.parse({ userName: ' Jace ', code: ' 012345 ' })).toEqual({
      userName: 'Jace',
      code: '012345',
    })
  })

  it.each([
    ['vazio', '', 'Informe o código.'],
    ['curto', '12345', 'O código tem 6 números. Confira no seu e-mail.'],
    ['longo', '1234567', 'O código tem 6 números. Confira no seu e-mail.'],
    ['com letra', '12345a', 'O código tem 6 números. Confira no seu e-mail.'],
  ])('recusa código %s', (_, code, message) => {
    expect(messagesOf(confirmEmailSchema.safeParse({ userName: 'Jace', code }))).toEqual([message])
  })
})

describe('onlyCodeDigits', () => {
  it('deixa só os números, até 6', () => {
    expect(onlyCodeDigits('123 456')).toBe('123456')
    expect(onlyCodeDigits('a1b2-c3')).toBe('123')
    expect(onlyCodeDigits('12345678')).toBe('123456')
  })
})
