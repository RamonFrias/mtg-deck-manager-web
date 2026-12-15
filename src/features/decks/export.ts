/** Nome de arquivo seguro a partir do nome do deck (sem caracteres que o Windows recusa). */
export function exportFileName(deckName: string) {
  const safe = Array.from(deckName)
    .map((char) => ((char.codePointAt(0) ?? 0) < 0x20 || '\\/:*?"<>|'.includes(char) ? '-' : char))
    .join('')
    .trim()
  return `${safe || 'deck'}.txt`
}
