import { useId, useState } from 'react'
import { Button } from '@/components/Button'
import { exportFileName } from '@/features/decks/export'
import { useExportDeck } from '@/features/decks/queries'
import { errorMessage } from '@/lib/errors'

interface ExportResult {
  text: string
  copied: boolean
}

/**
 * Exporta a lista no formato do MTG Arena: copia para a área de transferência e oferece o .txt. Se o
 * navegador não deixar copiar, a lista fica num campo para a pessoa copiar à mão.
 */
export function ExportDeck({ deckId, deckName }: { deckId: string; deckName: string }) {
  const exportDeck = useExportDeck(deckId)
  const [result, setResult] = useState<ExportResult | null>(null)
  const textId = useId()

  async function onExport() {
    setResult(null)
    let text: string
    try {
      text = await exportDeck.mutateAsync()
    } catch {
      return // o erro aparece pelo exportDeck.isError
    }
    let copied = false
    try {
      await navigator.clipboard.writeText(text)
      copied = true
    } catch {
      copied = false
    }
    setResult({ text, copied })
  }

  return (
    <div className="space-y-3">
      <Button variant="secondary" onClick={() => void onExport()} disabled={exportDeck.isPending}>
        {exportDeck.isPending ? 'Exportando...' : 'Exportar para Arena'}
      </Button>
      <p role="status" className="text-sm">
        {result &&
          (result.copied
            ? 'Lista copiada para a área de transferência. É só colar no MTG Arena.'
            : 'Não foi possível copiar automaticamente. Copie a lista abaixo.')}
      </p>
      {exportDeck.isError && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {errorMessage(exportDeck.error)}
        </p>
      )}
      {result && (
        <div className="space-y-2">
          <label htmlFor={textId} className="block text-sm font-medium">
            Lista no formato do MTG Arena
          </label>
          <textarea
            id={textId}
            readOnly
            rows={8}
            value={result.text}
            onFocus={(event) => event.currentTarget.select()}
            className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <a
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(result.text)}`}
            download={exportFileName(deckName)}
            className="inline-block text-sm font-medium text-blue-700 underline dark:text-blue-400"
          >
            Baixar .txt
          </a>
        </div>
      )}
    </div>
  )
}
