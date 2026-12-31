import { z } from 'zod'
import { countCharacters } from '@/lib/utils'

// Repetem as regras de conta da API (AccountRules, ADRs 0007 e 0008 de lá) só para dar feedback rápido.
// Quem decide é a API: os erros dela sempre chegam aos campos. A regra de caracteres invisíveis do nome
// (ADR 0008) fica só na API.

export const USER_NAME_MAX_LENGTH = 50
export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128
export const EMAIL_MAX_LENGTH = 254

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

/** O código de confirmação do e-mail tem 6 números (contrato da API). */
export const CONFIRMATION_CODE_LENGTH = 6
const CONFIRMATION_CODE_PATTERN = new RegExp(`^[0-9]{${CONFIRMATION_CODE_LENGTH}}$`)

/** Só os números do que foi digitado ou colado ("123 456" vira "123456"), até o tamanho do código. */
export function onlyCodeDigits(value: string): string {
  return value.replace(/[^0-9]/g, '').slice(0, CONFIRMATION_CODE_LENGTH)
}

export const confirmEmailSchema = z.object({
  userName,
  code: z
    .string()
    .trim()
    .min(1, 'Informe o código.')
    .pipe(
      z
        .string()
        .regex(
          CONFIRMATION_CODE_PATTERN,
          `O código tem ${CONFIRMATION_CODE_LENGTH} números. Confira no seu e-mail.`,
        ),
    ),
})

export type ConfirmEmailValues = z.infer<typeof confirmEmailSchema>
