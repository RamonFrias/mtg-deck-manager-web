import type { Deck, DeckSummary, FormatRules } from '@/features/decks/api'

// Dados de exemplo dos decks para os testes, no formato do contrato da API.

export const sessionUser = {
  id: 'u1',
  userName: 'Jace',
  email: 'jace@exemplo.com',
  emailConfirmed: true,
}

export const formats: FormatRules[] = [
  {
    format: 'modern',
    name: 'Modern',
    minMainDeck: 60,
    maxMainDeck: null,
    maxSideboard: 15,
    maxCopies: 4,
    singleton: false,
    hasCommander: false,
  },
  {
    format: 'commander',
    name: 'Commander',
    minMainDeck: 100,
    maxMainDeck: 100,
    maxSideboard: 0,
    maxCopies: 1,
    singleton: true,
    hasCommander: true,
  },
  {
    format: 'casual',
    name: 'Casual',
    minMainDeck: null,
    maxMainDeck: null,
    maxSideboard: null,
    maxCopies: null,
    singleton: false,
    hasCommander: false,
  },
]

export const DECK_ID = '0b6c2a7e-6f1d-4a54-9a51-3f1c2e4d5a6b'

export function makeDeck(overrides: Partial<Deck> = {}): Deck {
  return {
    id: DECK_ID,
    name: 'Burn',
    description: 'Queima tudo.',
    format: 'modern',
    isPublic: true,
    colors: ['R'],
    owner: { id: sessionUser.id, userName: sessionUser.userName },
    isOwner: true,
    counts: { main: 24, sideboard: 0, commander: 0 },
    isComplete: false,
    cards: [
      {
        name: 'Lightning Bolt',
        quantity: 4,
        zone: 'main',
        scryfallId: 'a1',
        manaCost: '{R}',
        typeLine: 'Instant',
        cmc: 1,
        imageUrl: 'https://cards.scryfall.io/normal/front/bolt.jpg',
      },
      {
        name: 'Mountain',
        quantity: 20,
        zone: 'main',
        scryfallId: 'a2',
        manaCost: null,
        typeLine: 'Basic Land — Mountain',
        cmc: 0,
        imageUrl: null,
      },
    ],
    warnings: [
      {
        code: 'below_min',
        message: 'Deck incompleto: o mínimo do Modern é 60 cartas no deck principal; tem 24.',
        cardName: null,
      },
    ],
    createdAt: '2026-12-15T10:00:00Z',
    updatedAt: '2026-12-15T10:00:00Z',
    ...overrides,
  }
}

export function makeSummary(overrides: Partial<DeckSummary> = {}): DeckSummary {
  return {
    id: DECK_ID,
    name: 'Burn',
    format: 'modern',
    isPublic: true,
    colors: ['R'],
    owner: { id: sessionUser.id, userName: sessionUser.userName },
    counts: { main: 60, sideboard: 15, commander: 0 },
    isComplete: true,
    updatedAt: '2026-12-15T10:00:00Z',
    ...overrides,
  }
}
