import { useId, useState, type KeyboardEvent, type Ref } from 'react'
import { AUTOCOMPLETE_MIN_LENGTH, useCardAutocomplete } from '@/features/decks/queries'
import { FIELD_CLASSES } from '@/components/fieldClasses'
import { errorMessage } from '@/lib/errors'
import { ApiError } from '@/lib/api'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { cn } from '@/lib/utils'

/** Espera depois da última tecla antes de buscar (a API pede 300 ms). */
export const AUTOCOMPLETE_DEBOUNCE_MS = 300

interface CardSearchProps {
  label: string
  /**
   * Carta escolhida (nome oficial, como a API devolveu). Devolver `false` recusa a escolha (ex.: quantidade
   * inválida): o texto fica no campo para tentar de novo.
   */
  onSelect: (name: string) => boolean | void
  hint?: string
  ref?: Ref<HTMLInputElement>
}

function searchErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 503) {
    return 'A busca de cartas está fora do ar agora. Tente de novo em instantes.'
  }
  return errorMessage(error)
}

/**
 * Campo de busca de carta com sugestões da API, no padrão combobox do WAI-ARIA: setas escolhem a opção
 * (aria-activedescendant), Enter adiciona, Esc fecha a lista (e, com ela fechada, limpa o campo).
 */
export function CardSearch({ label, onSelect, hint, ref }: CardSearchProps) {
  const inputId = useId()
  const listId = useId()
  const hintId = useId()
  const statusId = useId()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const typed = text.trim()
  const term = useDebouncedValue(typed, AUTOCOMPLETE_DEBOUNCE_MS)
  const search = useCardAutocomplete(term)
  const ready = typed.length >= AUTOCOMPLETE_MIN_LENGTH
  // Só mostra sugestões do que está digitado agora: sugestão de um termo anterior (durante o debounce ou a
  // busca nova) poderia ser escolhida com seta + Enter e adicionar a carta errada.
  const current = term.toLowerCase() === typed.toLowerCase() && !search.isFetching
  const options = ready && current ? (search.data ?? []) : []
  const expanded = open && options.length > 0
  const activeIndex = expanded && active < options.length ? active : -1
  const optionId = (index: number) => `${listId}-opcao-${index}`

  let status = ''
  if (ready) {
    if (search.isError) status = searchErrorMessage(search.error)
    else if (term !== typed || search.isFetching) status = 'Buscando cartas...'
    else if (search.isSuccess && options.length === 0) status = 'Nenhuma carta encontrada.'
    else if (open && options.length > 0) {
      status = `${options.length} ${options.length === 1 ? 'carta encontrada' : 'cartas encontradas'}. Use as setas para escolher.`
    }
  }

  function choose(name: string) {
    const accepted = onSelect(name) !== false
    if (accepted) setText('')
    setOpen(false)
    setActive(-1)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault()
        setOpen(true)
        if (options.length === 0) return
        const step = event.key === 'ArrowDown' ? 1 : -1
        const from = expanded ? activeIndex : -1
        const start = from === -1 && step === -1 ? options.length : from
        setActive((start + step + options.length) % options.length)
        return
      }
      case 'Enter':
        // Enter na busca nunca envia o formulário do deck.
        event.preventDefault()
        if (activeIndex >= 0) choose(options[activeIndex])
        return
      case 'Escape':
        event.preventDefault()
        if (expanded) {
          setOpen(false)
          setActive(-1)
        } else {
          setText('')
        }
        return
    }
  }

  return (
    <div className="relative space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-describedby={[hint ? hintId : null, statusId].filter(Boolean).join(' ')}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className={cn(FIELD_CLASSES)}
      />
      {hint && (
        <p id={hintId} className="text-sm text-slate-600 dark:text-slate-400">
          {hint}
        </p>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label="Cartas encontradas"
        hidden={!expanded}
        className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-md border border-slate-300 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
      >
        {options.map((name, index) => (
          <li
            key={name}
            id={optionId(index)}
            role="option"
            aria-selected={index === activeIndex}
            // mousedown com preventDefault: o clique não tira o foco do campo antes de escolher.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(name)}
            className={cn(
              'cursor-pointer px-3 py-2 text-sm',
              index === activeIndex
                ? 'bg-blue-700 text-white'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800',
            )}
          >
            {name}
          </li>
        ))}
      </ul>
      <p id={statusId} role="status" className="text-sm text-slate-600 dark:text-slate-400">
        {status}
      </p>
    </div>
  )
}
