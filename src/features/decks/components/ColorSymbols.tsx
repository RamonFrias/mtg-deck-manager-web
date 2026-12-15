import type { ColorSymbol } from '@/features/decks/api'
import { COLOR_NAMES } from '@/features/decks/rules'
import { cn } from '@/lib/utils'

const COLOR_CLASSES: Record<ColorSymbol | 'C', string> = {
  W: 'bg-mana-white text-slate-900',
  U: 'bg-mana-blue text-white',
  B: 'bg-mana-black text-white',
  R: 'bg-mana-red text-white',
  G: 'bg-mana-green text-white',
  C: 'bg-mana-colorless text-slate-900',
}

/**
 * Um símbolo de mana como bolinha com a letra; o leitor de tela ouve o nome da cor. Sem `label`, é só
 * decoração (quando o nome da cor já está escrito ao lado).
 */
export function ManaSymbol({ symbol, label }: { symbol: ColorSymbol | 'C'; label?: string }) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      title={label}
      className={cn(
        'inline-flex size-6 items-center justify-center rounded-full border border-slate-400 text-xs font-bold dark:border-slate-600',
        COLOR_CLASSES[symbol],
      )}
    >
      <span aria-hidden="true">{symbol}</span>
    </span>
  )
}

/** Cores do deck (WUBRG). Sem cor, mostra "Incolor". */
export function ColorSymbols({ colors }: { colors: readonly ColorSymbol[] }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label="Cores" role="group">
      {colors.length === 0 ? (
        <ManaSymbol symbol="C" label="Incolor" />
      ) : (
        colors.map((color) => <ManaSymbol key={color} symbol={color} label={COLOR_NAMES[color]} />)
      )}
    </span>
  )
}
