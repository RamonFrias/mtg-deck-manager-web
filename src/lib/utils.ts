import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Junta classes do Tailwind resolvendo conflitos (ex.: cn('p-2', cond && 'p-4') → 'p-4'). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Conta caracteres como a pessoa os vê (por code point): um emoji vale 1, como na API. */
export function countCharacters(value: string) {
  return Array.from(value).length
}
