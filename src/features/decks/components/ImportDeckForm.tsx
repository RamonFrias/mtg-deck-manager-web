import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/Button'
import { CheckboxField } from '@/components/CheckboxField'
import { FormAlert } from '@/components/FormAlert'
import { SelectField } from '@/components/SelectField'
import { TextAreaField } from '@/components/TextAreaField'
import { TextField } from '@/components/TextField'
import {
  deckRulesProblem,
  type Deck,
  type DeckRulesProblem,
  type FormatRules,
} from '@/features/decks/api'
import { DeckRuleErrors } from '@/features/decks/components/DeckIssues'
import { useImportDeck } from '@/features/decks/queries'
import {
  importDeckSchema,
  type ImportDeckInput,
  type ImportDeckValues,
} from '@/features/decks/schemas'
import { ApiError } from '@/lib/api'
import { NO_ALERT, applyApiError, type AlertState } from '@/lib/errors'

const FIELDS = ['name', 'format', 'text'] as const

const EXAMPLE = `Commander
1 Krenko, Mob Boss

Deck
4 Lightning Bolt
20 Mountain

Sideboard
2 Pyroblast`

/** Separador das mensagens da lista dentro do erro do campo (uma por linha da lista colada). */
const LINE_SEPARATOR = '\n'

export function ImportDeckForm({
  formats,
  onImported,
}: {
  formats: readonly FormatRules[]
  onImported: (deck: Deck) => void
}) {
  const importDeck = useImportDeck()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ImportDeckInput, unknown, ImportDeckValues>({
    resolver: zodResolver(importDeckSchema),
    defaultValues: { name: '', format: '', isPublic: false, text: '' },
  })
  const [alert, setAlert] = useState<AlertState>(NO_ALERT)
  const [rulesProblem, setRulesProblem] = useState<DeckRulesProblem | null>(null)

  async function onValid(values: ImportDeckValues) {
    setAlert(NO_ALERT)
    setRulesProblem(null)
    try {
      onImported(await importDeck.mutateAsync({ ...values, name: values.name || null }))
    } catch (error) {
      const problem = deckRulesProblem(error)
      if (problem) {
        setRulesProblem(problem)
        return
      }
      const { message, fieldFocused } = applyApiError(error, setError, FIELDS)
      // Cada linha da lista com problema vem numa mensagem própria ("Linha 3: ..."): mostra uma por item.
      const lines = error instanceof ApiError ? error.problem?.errors?.text : undefined
      if (lines && lines.length > 0) {
        setError('text', { type: 'server', message: lines.join(LINE_SEPARATOR) })
      }
      setAlert({ message, focus: !fieldFocused })
    }
  }

  const textError = errors.text?.message?.split(LINE_SEPARATOR)

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onValid, () => {
        setAlert(NO_ALERT)
        setRulesProblem(null)
      })}
      className="space-y-4"
    >
      <FormAlert message={alert.message} focusOnShow={alert.focus} />
      {rulesProblem && <DeckRuleErrors problem={rulesProblem} />}
      <TextAreaField
        label="Lista do deck"
        rows={14}
        spellCheck={false}
        placeholder={EXAMPLE}
        hint="Cole a lista exportada do MTG Arena (ou de um site de decks): uma carta por linha, como “4 Lightning Bolt”. Seções Commander, Deck e Sideboard são reconhecidas."
        error={textError}
        className="font-mono text-sm"
        {...register('text')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Formato" error={errors.format?.message} {...register('format')}>
          <option value="">Escolha o formato</option>
          {formats.map((item) => (
            <option key={item.format} value={item.format}>
              {item.name}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Nome do deck (opcional)"
          hint="Sem nome, usa o da lista ou “Deck importado”."
          error={errors.name?.message}
          {...register('name')}
        />
      </div>
      <CheckboxField
        label="Deck público"
        hint="Aparece na comunidade e qualquer pessoa pode ver."
        {...register('isPublic')}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Importando...' : 'Importar deck'}
      </Button>
    </form>
  )
}
