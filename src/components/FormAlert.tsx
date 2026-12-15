import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

interface FormAlertProps {
  message: string | null
  /** Leva o foco para o alerta quando a mensagem aparece (use quando nenhum campo recebeu o foco). */
  focusOnShow?: boolean
}

/**
 * Erro geral do formulário (o que não é de um campo). Fica sempre no DOM, vazio quando não há erro: assim o
 * leitor de tela anuncia a mensagem quando ela aparece.
 */
export function FormAlert({ message, focusOnShow = false }: FormAlertProps) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (message && focusOnShow) ref.current?.focus()
  }, [message, focusOnShow])

  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className={cn(
        'focus:outline-none',
        message &&
          'rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200',
      )}
    >
      {message}
    </div>
  )
}
