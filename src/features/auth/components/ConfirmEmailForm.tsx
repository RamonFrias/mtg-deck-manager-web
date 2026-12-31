import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/Button'
import { FormAlert } from '@/components/FormAlert'
import { TextField } from '@/components/TextField'
import type { User } from '@/features/auth/api'
import { useConfirmEmail, useResendConfirmation } from '@/features/auth/queries'
import {
  CONFIRMATION_CODE_LENGTH,
  confirmEmailSchema,
  onlyCodeDigits,
  type ConfirmEmailValues,
} from '@/features/auth/schemas'
import { ApiError } from '@/lib/api'
import { NO_ALERT, applyApiError, errorMessage, type AlertState } from '@/lib/errors'
import { useCountdown } from '@/lib/useCountdown'

/** A API só manda outro código 60 s depois do último envio. */
export const RESEND_WAIT_SECONDS = 60
/** Não diz se a conta existe nem se já foi confirmada (a API responde 202 sempre). */
export const RESEND_SENT_MESSAGE =
  'Se a conta existir e não estiver confirmada, enviamos um novo código.'

interface ConfirmEmailFormProps {
  /** Usuário que veio do cadastro ou do login; sem ele, o formulário pede o nome de usuário. */
  knownUserName?: string
  /** O código acabou de ser enviado (cadastro): o "Reenviar código" já começa esperando. */
  justSent?: boolean
  onSuccess: (user: User) => void
}

function secondsText(seconds: number) {
  return `${seconds} ${seconds === 1 ? 'segundo' : 'segundos'}`
}

export function ConfirmEmailForm({
  knownUserName,
  justSent = false,
  onSuccess,
}: ConfirmEmailFormProps) {
  const confirm = useConfirmEmail()
  const resend = useResendConfirmation()
  const {
    register,
    handleSubmit,
    setError,
    trigger,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ConfirmEmailValues>({
    resolver: zodResolver(confirmEmailSchema),
    defaultValues: { userName: knownUserName ?? '', code: '' },
  })
  const [alert, setAlert] = useState<AlertState>(NO_ALERT)
  const [resendMessage, setResendMessage] = useState('')
  const countdown = useCountdown(justSent ? RESEND_WAIT_SECONDS : 0)
  const countdownId = useId()
  const waiting = countdown.remaining > 0
  const resendBlocked = waiting || resend.isPending
  // Com o usuário já conhecido não há campo de nome: um erro dele da API vai para o alerta.
  const fields = knownUserName ? (['code'] as const) : (['userName', 'code'] as const)
  const codeField = register('code')

  async function onValid(values: ConfirmEmailValues) {
    setAlert(NO_ALERT)
    try {
      onSuccess(await confirm.mutateAsync(values))
    } catch (error) {
      // Código inválido, expirado ou com tentativas esgotadas: 400 com uma mensagem só em errors.code.
      const { message, fieldFocused } = applyApiError(error, setError, fields)
      setAlert({ message, focus: !fieldFocused })
    }
  }

  async function onResend() {
    // aria-disabled (e não disabled) para o botão continuar focável e ler quanto falta.
    if (resendBlocked) return
    setAlert(NO_ALERT)
    setResendMessage('')
    if (!knownUserName && !(await trigger('userName', { shouldFocus: true }))) return
    try {
      await resend.mutateAsync({ userName: getValues('userName').trim() })
      setResendMessage(RESEND_SENT_MESSAGE)
      countdown.start(RESEND_WAIT_SECONDS)
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        countdown.start(error.retryAfterSeconds ?? RESEND_WAIT_SECONDS)
      }
      setAlert({ message: errorMessage(error), focus: false })
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onValid, () => setAlert(NO_ALERT))}
      className="space-y-4"
    >
      <FormAlert message={alert.message} focusOnShow={alert.focus} />
      {!knownUserName && (
        <TextField
          label="Nome de usuário"
          autoComplete="username"
          error={errors.userName?.message}
          {...register('userName')}
        />
      )}
      <TextField
        label="Código"
        hint={`${CONFIRMATION_CODE_LENGTH} números, enviados para o seu e-mail.`}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        spellCheck={false}
        error={errors.code?.message}
        className="font-mono tracking-widest"
        {...codeField}
        onChange={(event) => {
          // Só números, até 6: letra, espaço e traço (de um código colado) somem enquanto digita. Sem
          // maxLength no input, senão o navegador cortaria "123 456" colado antes de limpar.
          event.target.value = onlyCodeDigits(event.target.value)
          return codeField.onChange(event)
        }}
      />
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Confirmando...' : 'Confirmar'}
      </Button>

      <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <Button
          variant="secondary"
          aria-disabled={resendBlocked || undefined}
          aria-describedby={waiting ? countdownId : undefined}
          onClick={() => void onResend()}
          className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
        >
          {resend.isPending ? 'Reenviando...' : 'Reenviar código'}
        </Button>
        {/* Fora de região viva: o leitor de tela lê quanto falta ao focar o botão, sem anunciar cada segundo. */}
        {waiting && (
          <p id={countdownId} className="text-sm text-slate-600 dark:text-slate-400">
            Você pode pedir outro código em {secondsText(countdown.remaining)}.
          </p>
        )}
        <p role="status" className="text-sm text-slate-700 dark:text-slate-300">
          {resendMessage}
        </p>
      </div>
    </form>
  )
}
