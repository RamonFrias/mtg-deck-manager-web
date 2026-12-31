import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/Button'
import { FormAlert } from '@/components/FormAlert'
import { TextField } from '@/components/TextField'
import { isEmailNotConfirmed, type User } from '@/features/auth/api'
import { useLogin } from '@/features/auth/queries'
import { loginSchema, type LoginValues } from '@/features/auth/schemas'
import { NO_ALERT, applyApiError, type AlertState } from '@/lib/errors'

const FIELDS = ['userName', 'password'] as const

interface LoginFormProps {
  onSuccess: (user: User) => void
  /** Senha certa, mas o e-mail ainda não foi confirmado (403 `email_not_confirmed`). */
  onEmailNotConfirmed: (userName: string) => void
}

export function LoginForm({ onSuccess, onEmailNotConfirmed }: LoginFormProps) {
  const login = useLogin()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { userName: '', password: '' },
  })
  const [alert, setAlert] = useState<AlertState>(NO_ALERT)

  async function onValid(values: LoginValues) {
    setAlert(NO_ALERT)
    try {
      onSuccess(await login.mutateAsync(values))
    } catch (error) {
      if (isEmailNotConfirmed(error)) {
        onEmailNotConfirmed(values.userName)
        return
      }
      // 401 vem com um texto único (não diz se o usuário existe nem se a conta bloqueou): mostra como veio.
      const { message, fieldFocused } = applyApiError(error, setError, FIELDS)
      setAlert({ message, focus: !fieldFocused })
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onValid, () => setAlert(NO_ALERT))}
      className="space-y-4"
    >
      <FormAlert message={alert.message} focusOnShow={alert.focus} />
      <TextField
        label="Nome de usuário"
        autoComplete="username"
        error={errors.userName?.message}
        {...register('userName')}
      />
      <TextField
        label="Senha"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Entrando...' : 'Entrar'}
      </Button>
    </form>
  )
}
