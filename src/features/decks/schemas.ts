import { z } from 'zod'
import { DECK_FORMATS, DECK_ZONES, type Deck } from '@/features/decks/api'
import { countCharacters } from '@/lib/utils'

// Repetem os limites técnicos da API (DeckRules, ADR 0009 de lá) só para dar feedback rápido. As regras do
// formato (mínimo, máximo, cópias) ficam em rules.ts e não bloqueiam: quem decide é a API.

export const DECK_NAME_MAX_LENGTH = 100
export const DESCRIPTION_MAX_LENGTH = 2000
export const MAX_CARD_LINES = 250
export const MAX_QUANTITY = 250
/** Tamanho máximo da lista colada na importação (ADR 0012 da API). */
export const IMPORT_TEXT_MAX_LENGTH = 20_000

const format = z.string().pipe(z.enum(DECK_FORMATS, { error: 'Escolha o formato do deck.' }))

const deckName = z
  .string()
  .trim()
  .refine(
    (value) => countCharacters(value) <= DECK_NAME_MAX_LENGTH,
    `O nome do deck pode ter no máximo ${DECK_NAME_MAX_LENGTH} caracteres.`,
  )

/** Quantidade de uma linha de carta; vale também para o campo "Quantidade" de quem adiciona a carta. */
export const cardQuantitySchema = z
  .number({ error: 'Informe a quantidade.' })
  .int('A quantidade precisa ser um número inteiro.')
  .min(1, `A quantidade vai de 1 a ${MAX_QUANTITY}.`)
  .max(MAX_QUANTITY, `A quantidade vai de 1 a ${MAX_QUANTITY}.`)

const deckCard = z.object({
  name: z.string().trim().min(1, 'Informe o nome da carta.'),
  quantity: cardQuantitySchema,
  zone: z.enum(DECK_ZONES),
})

export const deckSchema = z.object({
  name: deckName.pipe(z.string().min(1, 'Informe o nome do deck.')),
  description: z
    .string()
    .trim()
    .refine(
      (value) => countCharacters(value) <= DESCRIPTION_MAX_LENGTH,
      `A descrição pode ter no máximo ${DESCRIPTION_MAX_LENGTH} caracteres.`,
    ),
  format,
  isPublic: z.boolean(),
  cards: z
    .array(deckCard)
    .max(MAX_CARD_LINES, `O deck pode ter no máximo ${MAX_CARD_LINES} linhas de cartas.`),
})

export const importDeckSchema = z.object({
  name: deckName,
  format,
  isPublic: z.boolean(),
  text: z
    .string()
    .refine((value) => value.trim().length > 0, 'Cole a lista do deck.')
    .refine(
      (value) => value.length <= IMPORT_TEXT_MAX_LENGTH,
      `A lista pode ter no máximo ${IMPORT_TEXT_MAX_LENGTH} caracteres.`,
    ),
})

export type DeckFormInput = z.input<typeof deckSchema>
export type DeckFormValues = z.output<typeof deckSchema>
export type ImportDeckInput = z.input<typeof importDeckSchema>
export type ImportDeckValues = z.output<typeof importDeckSchema>

export const EMPTY_DECK: DeckFormInput = {
  name: '',
  description: '',
  format: '',
  isPublic: false,
  cards: [],
}

/** O deck que veio da API como valores iniciais do editor. */
export function deckToForm(deck: Deck): DeckFormInput {
  return {
    name: deck.name,
    description: deck.description ?? '',
    format: deck.format,
    isPublic: deck.isPublic,
    cards: deck.cards.map(({ name, quantity, zone }) => ({ name, quantity, zone })),
  }
}
