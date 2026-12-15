import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/Button'
import { FormAlert } from '@/components/FormAlert'
import { TextField } from '@/components/TextField'
import type { User } from '@/features/auth/api'
import { useRegister } from '@/features/auth/queries'
import {
  PASSWORD_MIN_LENGTH,
  USER_NAME_MAX_LENGTH,
  registerSchema,
  type RegisterValues,
} from '@/features/auth/schemas'
import { NO_ALERT, applyApiError, type AlertState } from '@/lib/errors'

const FIELDS = ['userName', 'email', 'password'] as const

export function RegisterForm({ onSuccess }: { onSuccess: (user: User) => void }) {
  const registerAccount = useRegister()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { userName: '', email: '', password: '' },
  })
  const [alert, setAlert] = useState<AlertState>(NO_ALERT)

  async function onValid(values: RegisterValues) {
    setAlert(NO_ALERT)
    try {
      onSuccess(await registerAccount.mutateAsync(values))
    } catch (error) {
      // 400 (regra de algum campo) e 409 (nome ou e-mail já em uso) vêm em errors.<campo>.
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
        hint={`Até ${USER_NAME_MAX_LENGTH} caracteres. É o nome que aparece nos seus decks.`}
        error={errors.userName?.message}
        {...register('userName')}
      />
      <TextField
        label="E-mail"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <TextField
        label="Senha"
        type="password"
        autoComplete="new-password"
        hint={`Pelo menos ${PASSWORD_MIN_LENGTH} caracteres, com letra maiúscula, minúscula, número e caractere especial.`}
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Criando a conta...' : 'Criar conta'}
      </Button>
    </form>
  )
}
