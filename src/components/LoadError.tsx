import { Button } from '@/components/Button'

/** Falha ao carregar os dados de uma tela, com o botão de tentar de novo. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="space-y-3">
      <p role="alert" className="text-red-700 dark:text-red-400">
        {message}
      </p>
      <Button variant="secondary" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  )
}
