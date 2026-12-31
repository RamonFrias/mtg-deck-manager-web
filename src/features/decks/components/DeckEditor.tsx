import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { useFieldArray, useForm, useWatch, type Path } from 'react-hook-form'
import { Link } from 'react-router'
import { Button } from '@/components/Button'
import { CheckboxField } from '@/components/CheckboxField'
import { FormAlert } from '@/components/FormAlert'
import { SelectField } from '@/components/SelectField'
import { TextAreaField } from '@/components/TextAreaField'
import { TextField } from '@/components/TextField'
import { FIELD_CLASSES, FIELD_ERROR_CLASSES } from '@/components/fieldClasses'
import {
  deckRulesProblem,
  type Deck,
  type DeckRequest,
  type DeckRulesProblem,
  type DeckZone,
  type FormatRules,
} from '@/features/decks/api'
import { AddQuantityField } from '@/features/decks/components/AddQuantityField'
import { CardSearch } from '@/features/decks/components/CardSearch'
import { DeckRuleErrors } from '@/features/decks/components/DeckIssues'
import {
  ZONE_LABELS,
  allowedZones,
  copyLimitHint,
  copyProblems,
  countZones,
  zoneCounters,
} from '@/features/decks/rules'
import {
  DECK_NAME_MAX_LENGTH,
  MAX_QUANTITY,
  cardQuantitySchema,
  deckSchema,
  type DeckFormInput,
  type DeckFormValues,
} from '@/features/decks/schemas'
import { NO_ALERT, applyApiError, type AlertState } from '@/lib/errors'
import { cn } from '@/lib/utils'

function toRequest(values: DeckFormValues): DeckRequest {
  return { ...values, description: values.description || null }
}

/** Campos que recebem os erros 400 da API, na ordem do foco (as cartas vêm como cards[i].name). */
function errorFields(cardCount: number): Path<DeckFormInput>[] {
  const cards = Array.from({ length: cardCount }, (_, index) => [
    `cards.${index}.name` as const,
    `cards.${index}.quantity` as const,
    `cards.${index}.zone` as const,
  ]).flat()
  return ['name', 'description', 'format', ...cards]
}

interface DeckEditorProps {
  formats: readonly FormatRules[]
  defaultValues: DeckFormInput
  submitLabel: string
  pendingLabel: string
  /** Para onde vai o "Cancelar". */
  cancelTo: string
  onSubmit: (body: DeckRequest) => Promise<Deck>
  onSaved: (deck: Deck) => void
}

export function DeckEditor({
  formats,
  defaultValues,
  submitLabel,
  pendingLabel,
  cancelTo,
  onSubmit,
  onSaved,
}: DeckEditorProps) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm<DeckFormInput, unknown, DeckFormValues>({
    resolver: zodResolver(deckSchema),
    defaultValues,
  })
  const { fields, append, remove } = useFieldArray({ control, name: 'cards' })
  const cards = useWatch({ control, name: 'cards' })
  const format = useWatch({ control, name: 'format' })
  const [alert, setAlert] = useState<AlertState>(NO_ALERT)
  const [rulesProblem, setRulesProblem] = useState<DeckRulesProblem | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [addZone, setAddZone] = useState<DeckZone>('main')
  const [addQuantity, setAddQuantity] = useState('1')
  const [addQuantityError, setAddQuantityError] = useState<string>()
  const searchRef = useRef<HTMLInputElement>(null)
  const addQuantityRef = useRef<HTMLInputElement>(null)

  const rules = formats.find((item) => item.format === format)
  const zones = allowedZones(rules)
  const targetZone = zones.includes(addZone) ? addZone : 'main'
  const counters = zoneCounters(rules, countZones(cards))
  const copies = copyProblems(rules, cards)

  /** A quantidade do campo "Quantidade", ou null (com o erro no campo e o foco nele) se for inválida. */
  function readAddQuantity(): number | null {
    const text = addQuantity.trim()
    const result = cardQuantitySchema.safeParse(text === '' ? undefined : Number(text))
    if (result.success) return result.data
    setAddQuantityError(result.error.issues[0]?.message ?? 'Informe a quantidade.')
    addQuantityRef.current?.focus()
    return null
  }

  function addCard(name: string) {
    const quantity = readAddQuantity()
    if (quantity === null) return false

    const key = name.toLowerCase()
    // Mesma carta na mesma zona vira uma linha só (a API também soma as linhas repetidas). Passar do limite do
    // formato só avisa (copyProblems): quem decide é a API.
    const index = getValues('cards').findIndex(
      (card) => card.name.toLowerCase() === key && card.zone === targetZone,
    )
    let total = quantity
    if (index >= 0) {
      const current = getValues(`cards.${index}.quantity`)
      total = (Number.isFinite(current) ? current : 0) + quantity
      // Passou do limite técnico: o erro aparece na linha já, não só ao salvar.
      setValue(`cards.${index}.quantity`, total, {
        shouldDirty: true,
        shouldValidate: isSubmitted || total > MAX_QUANTITY,
      })
    } else {
      append({ name, quantity, zone: targetZone }, { shouldFocus: false })
    }
    const zone = ZONE_LABELS[targetZone]
    const added =
      quantity === 1
        ? `${name} adicionada em ${zone}.`
        : `${quantity} cópias de ${name} adicionadas em ${zone}.`
    setAnnouncement(
      total > MAX_QUANTITY
        ? `${added} A linha ficou com ${total}; o máximo é ${MAX_QUANTITY}.`
        : added,
    )
    // Pronta para a próxima carta: 1 cópia e o foco na busca.
    setAddQuantity('1')
    setAddQuantityError(undefined)
    searchRef.current?.focus()
    return true
  }

  /** Botões − e + da linha: de 1 até o limite técnico. */
  function stepQuantity(index: number, step: 1 | -1) {
    const current = getValues(`cards.${index}.quantity`)
    const base = Number.isFinite(current) ? current : 0
    const next = Math.min(MAX_QUANTITY, Math.max(1, base + step))
    setValue(`cards.${index}.quantity`, next, { shouldDirty: true, shouldValidate: isSubmitted })
  }

  function removeCard(index: number, name: string) {
    remove(index)
    setAnnouncement(`${name} removida.`)
    searchRef.current?.focus()
  }

  async function onValid(values: DeckFormValues) {
    setAlert(NO_ALERT)
    setRulesProblem(null)
    try {
      onSaved(await onSubmit(toRequest(values)))
    } catch (error) {
      // 422: passou de algum máximo do formato. Vem com a lista do que bloqueou e os avisos.
      const problem = deckRulesProblem(error)
      if (problem) {
        setRulesProblem(problem)
        return
      }
      const { message, fieldFocused } = applyApiError(
        error,
        setError,
        errorFields(values.cards.length),
      )
      setAlert({ message, focus: !fieldFocused })
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onValid, () => {
        setAlert(NO_ALERT)
        setRulesProblem(null)
      })}
      className="space-y-6"
    >
      <FormAlert message={alert.message} focusOnShow={alert.focus} />
      {rulesProblem && <DeckRuleErrors problem={rulesProblem} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Nome do deck"
          hint={`Até ${DECK_NAME_MAX_LENGTH} caracteres.`}
          error={errors.name?.message}
          {...register('name')}
        />
        <SelectField label="Formato" error={errors.format?.message} {...register('format')}>
          <option value="">Escolha o formato</option>
          {formats.map((item) => (
            <option key={item.format} value={item.format}>
              {item.name}
            </option>
          ))}
        </SelectField>
      </div>
      <TextAreaField
        label="Descrição (opcional)"
        rows={3}
        error={errors.description?.message}
        {...register('description')}
      />
      <CheckboxField
        label="Deck público"
        hint="Aparece na comunidade e qualquer pessoa pode ver. Só você edita."
        {...register('isPublic')}
      />

      <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
        <legend className="px-1 text-lg font-semibold">Cartas</legend>

        <ul
          aria-live="polite"
          aria-label="Contagem por zona"
          className="flex flex-wrap gap-2 text-sm"
        >
          {counters.map((counter) => (
            <li
              key={counter.zone}
              className={cn(
                'rounded-md border px-3 py-1',
                counter.over
                  ? 'border-red-600 bg-red-50 font-semibold text-red-800 dark:border-red-500 dark:bg-red-950 dark:text-red-200'
                  : 'border-slate-300 dark:border-slate-700',
              )}
            >
              {counter.label} {counter.value}
              {counter.over && <span className="sr-only"> (acima do máximo)</span>}
            </li>
          ))}
        </ul>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,12rem)_1fr]">
          <SelectField
            label="Adicionar em"
            value={targetZone}
            onChange={(event) => setAddZone(event.target.value as DeckZone)}
          >
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {ZONE_LABELS[zone]}
              </option>
            ))}
          </SelectField>
          <AddQuantityField
            ref={addQuantityRef}
            value={addQuantity}
            hint={copyLimitHint(rules)}
            error={addQuantityError}
            onChange={(value) => {
              setAddQuantity(value)
              setAddQuantityError(undefined)
            }}
            onEnter={() => {
              if (readAddQuantity() !== null) searchRef.current?.focus()
            }}
          />
        </div>
        <CardSearch
          ref={searchRef}
          label="Adicionar carta"
          hint="Digite pelo menos 2 letras do nome em inglês e escolha com as setas e Enter."
          onSelect={addCard}
        />
        <p role="status" className="sr-only">
          {announcement}
        </p>

        {fields.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">Nenhuma carta ainda.</p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {fields.map((field, index) => {
              const name = field.name
              const rowErrors = errors.cards?.[index]
              const copyProblem = copies.get(name.trim().toLowerCase())
              const ids = {
                name: `${field.id}-nome-erro`,
                quantity: `${field.id}-quantidade-erro`,
                zone: `${field.id}-zona-erro`,
                copies: `${field.id}-copias`,
              }
              const describedBy = [
                rowErrors?.name && ids.name,
                rowErrors?.quantity && ids.quantity,
                rowErrors?.zone && ids.zone,
                copyProblem && ids.copies,
              ]
                .filter(Boolean)
                .join(' ')
              const rowQuantity = cards[index]?.quantity ?? field.quantity
              const rowZone = cards[index]?.zone ?? field.zone
              const rowZones = zones.includes(rowZone) ? zones : [...zones, rowZone]
              return (
                <li key={field.id} className="space-y-1 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      readOnly
                      tabIndex={-1}
                      aria-label={`Carta ${index + 1}`}
                      aria-invalid={rowErrors?.name ? true : undefined}
                      aria-describedby={rowErrors?.name ? ids.name : undefined}
                      className={cn(
                        'min-w-0 flex-1 basis-40 rounded-md border border-transparent bg-transparent px-1 py-2 font-medium',
                        rowErrors?.name && FIELD_ERROR_CLASSES,
                      )}
                      {...register(`cards.${index}.name`)}
                    />
                    <div className="flex items-center gap-1">
                      {/* Rótulo visual: o nome acessível do campo ("Quantidade de X", no aria-label) começa
                          com esse texto (WCAG 2.5.3) e diz de qual carta é. */}
                      <span
                        aria-hidden="true"
                        className="pr-1 text-sm text-slate-600 dark:text-slate-400"
                      >
                        Quantidade
                      </span>
                      {/* Os botões − e + são para mouse e toque (no celular o campo não tem setas). Pelo
                          teclado, as setas no campo já sobem e descem; por isso ficam fora do Tab. */}
                      <Button
                        variant="secondary"
                        tabIndex={-1}
                        aria-label={`Diminuir quantidade de ${name}`}
                        disabled={Number.isFinite(rowQuantity) && rowQuantity <= 1}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => stepQuantity(index, -1)}
                        className="h-10 w-10 px-0 text-base"
                      >
                        −
                      </Button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_QUANTITY}
                        aria-label={`Quantidade de ${name}`}
                        aria-invalid={rowErrors?.quantity ? true : undefined}
                        aria-describedby={describedBy || undefined}
                        className={cn(
                          FIELD_CLASSES,
                          'w-20',
                          rowErrors?.quantity && FIELD_ERROR_CLASSES,
                        )}
                        {...register(`cards.${index}.quantity`, { valueAsNumber: true })}
                      />
                      <Button
                        variant="secondary"
                        tabIndex={-1}
                        aria-label={`Aumentar quantidade de ${name}`}
                        disabled={Number.isFinite(rowQuantity) && rowQuantity >= MAX_QUANTITY}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => stepQuantity(index, 1)}
                        className="h-10 w-10 px-0 text-base"
                      >
                        +
                      </Button>
                    </div>
                    <select
                      aria-label={`Zona de ${name}`}
                      aria-invalid={rowErrors?.zone ? true : undefined}
                      className={cn(FIELD_CLASSES, 'w-36', rowErrors?.zone && FIELD_ERROR_CLASSES)}
                      {...register(`cards.${index}.zone`)}
                    >
                      {rowZones.map((zone) => (
                        <option key={zone} value={zone}>
                          {ZONE_LABELS[zone]}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="secondary"
                      aria-label={`Remover ${name}`}
                      onClick={() => removeCard(index, name)}
                    >
                      Remover
                    </Button>
                  </div>
                  {rowErrors?.name && (
                    <p id={ids.name} className="text-sm text-red-700 dark:text-red-400">
                      {rowErrors.name.message}
                    </p>
                  )}
                  {rowErrors?.quantity && (
                    <p id={ids.quantity} className="text-sm text-red-700 dark:text-red-400">
                      {rowErrors.quantity.message}
                    </p>
                  )}
                  {rowErrors?.zone && (
                    <p id={ids.zone} className="text-sm text-red-700 dark:text-red-400">
                      {rowErrors.zone.message}
                    </p>
                  )}
                  {copyProblem && (
                    <p id={ids.copies} className="text-sm text-amber-800 dark:text-amber-300">
                      {copyProblem}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {errors.cards?.root?.message && (
          <p className="text-sm text-red-700 dark:text-red-400">{errors.cards.root.message}</p>
        )}
        {errors.cards?.message && (
          <p className="text-sm text-red-700 dark:text-red-400">{errors.cards.message}</p>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? pendingLabel : submitLabel}
        </Button>
        <Link
          to={cancelTo}
          className="inline-flex items-center px-2 text-sm font-medium text-blue-700 underline dark:text-blue-400"
        >
          Cancelar
        </Link>
      </div>
    </form>
  )
}
