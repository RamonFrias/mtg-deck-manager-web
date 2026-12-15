import { z } from 'zod'

// Repetem as regras de conta da API (AccountRules, ADRs 0007 e 0008 de lá) só para dar feedback rápido.
// Quem decide é a API: os erros dela sempre chegam aos campos. A regra de caracteres invisíveis do nome
// (ADR 0008) fica só na API.

export const USER_NAME_MAX_LENGTH = 50
export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128
export const EMAIL_MAX_LENGTH = 254

/** Conta caracteres como a pessoa os vê (por code point): um emoji vale 1, como na API. */
export function countCharacters(value: string) {
  return Array.from(value).length
}

const userName = z
  .string()
  .trim()
  .min(1, 'Informe o nome de usuário.')
  .refine(
    (value) => countCharacters(value) <= USER_NAME_MAX_LENGTH,
    `O nome de usuário pode ter no máximo ${USER_NAME_MAX_LENGTH} caracteres.`,
  )

const email = z
  .string()
  .trim()
  .min(1, 'Informe o e-mail.')
  .max(EMAIL_MAX_LENGTH, `O e-mail pode ter no máximo ${EMAIL_MAX_LENGTH} caracteres.`)
  .pipe(z.email('Informe um e-mail válido.'))

// Categorias do Unicode, como na API: "Ç" é maiúscula e "ç" é letra (não conta como especial).
// O tamanho é em unidades UTF-16 (string.length), o mesmo do string.Length do .NET.
const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`)
  .max(PASSWORD_MAX_LENGTH, `A senha pode ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`)
  .regex(/\p{Lu}/u, 'A senha precisa ter pelo menos uma letra maiúscula.')
  .regex(/\p{Ll}/u, 'A senha precisa ter pelo menos uma letra minúscula.')
  .regex(/\p{Nd}/u, 'A senha precisa ter pelo menos um número.')
  .regex(
    /[^\p{L}\p{Nd}]/u,
    'A senha precisa ter pelo menos um caractere especial (por exemplo: ! @ # $ %).',
  )

export const loginSchema = z.object({
  userName,
  // No login só se exige a senha; as regras de formato valem no cadastro.
  password: z.string().min(1, 'Informe a senha.'),
})

export const registerSchema = z.object({
  userName,
  email,
  password: newPassword,
})

export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.infer<typeof registerSchema>
