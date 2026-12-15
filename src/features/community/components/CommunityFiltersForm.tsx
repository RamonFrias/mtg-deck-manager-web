import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/Button'
import { SelectField } from '@/components/SelectField'
import { TextField } from '@/components/TextField'
import { COLORLESS, selectedColors, type CommunityQuery } from '@/features/community/filters'
import {
  COLOR_SYMBOLS,
  DECK_FORMATS,
  type ColorSymbol,
  type DeckFormat,
  type FormatRules,
} from '@/features/decks/api'
import { ManaSymbol } from '@/features/decks/components/ColorSymbols'
import { COLOR_NAMES } from '@/features/decks/rules'
import { cn } from '@/lib/utils'

type FilterChange = Partial<Omit<CommunityQuery, 'page'>>

interface CommunityFiltersFormProps {
  filters: CommunityQuery
  formats: readonly FormatRules[] | undefined
  /** Novo valor dos filtros que mudaram (a página volta para a 1). */
  onChange: (change: FilterChange) => void
}

function Toggle({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm',
        'focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:outline-none',
        pressed
          ? 'border-blue-700 bg-blue-50 font-semibold text-blue-900 dark:border-blue-400 dark:bg-blue-950 dark:text-blue-100'
          : 'border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800',
      )}
    >
      {children}
    </button>
  )
}

/** Filtros da comunidade: formato e cores mudam na hora; nome do deck e dono, ao buscar. */
export function CommunityFiltersForm({ filters, formats, onChange }: CommunityFiltersFormProps) {
  const [q, setQ] = useState(filters.q ?? '')
  const [owner, setOwner] = useState(filters.owner ?? '')
  // Quando a URL muda por fora (Voltar do navegador, Limpar filtros), os campos de texto acompanham. Ajusta
  // durante a renderização em vez de remontar o formulário, para o foco não se perder a cada busca.
  const [fromUrl, setFromUrl] = useState({ q: filters.q, owner: filters.owner })
  if (fromUrl.q !== filters.q || fromUrl.owner !== filters.owner) {
    setFromUrl({ q: filters.q, owner: filters.owner })
    setQ(filters.q ?? '')
    setOwner(filters.owner ?? '')
  }
  const colors = selectedColors(filters.colors)
  const colorless = filters.colors === COLORLESS

  function toggleColor(symbol: ColorSymbol) {
    const next = colors.includes(symbol)
      ? colors.filter((color) => color !== symbol)
      : [...colors, symbol]
    const ordered = COLOR_SYMBOLS.filter((color) => next.includes(color)).join('')
    onChange({ colors: ordered || undefined })
  }

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onChange({ q: q.trim() || undefined, owner: owner.trim() || undefined })
  }

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <SelectField
        label="Formato"
        value={filters.format ?? ''}
        onChange={(event) =>
          onChange({ format: (event.target.value || undefined) as DeckFormat | undefined })
        }
      >
        <option value="">Todos os formatos</option>
        {(formats ?? DECK_FORMATS.map((format) => ({ format, name: format }))).map((item) => (
          <option key={item.format} value={item.format}>
            {item.name}
          </option>
        ))}
      </SelectField>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Cores</legend>
        <p id="filtro-cores-ajuda" className="text-sm text-slate-600 dark:text-slate-400">
          Mostra os decks que têm todas as cores marcadas.
        </p>
        <div className="flex flex-wrap gap-2" aria-describedby="filtro-cores-ajuda" role="group">
          {COLOR_SYMBOLS.map((symbol) => (
            <Toggle
              key={symbol}
              pressed={colors.includes(symbol)}
              onClick={() => toggleColor(symbol)}
            >
              <ManaSymbol symbol={symbol} />
              {COLOR_NAMES[symbol]}
            </Toggle>
          ))}
          <Toggle
            pressed={colorless}
            onClick={() => onChange({ colors: colorless ? undefined : COLORLESS })}
          >
            <ManaSymbol symbol="C" />
            Incolor
          </Toggle>
        </div>
      </fieldset>

      <form role="search" aria-label="Buscar decks" onSubmit={onSearch} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Nome do deck"
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
          <TextField
            label="Dono"
            type="search"
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
          />
        </div>
        <Button type="submit">Buscar</Button>
      </form>
    </div>
  )
}
