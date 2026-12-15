import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { RegisterForm } from '@/features/auth/components/RegisterForm'
import { useCurrentUser } from '@/features/auth/queries'
import {
  CONFIRM_EMAIL_PATH,
  LOGIN_PATH,
  RETURN_PARAM,
  safeReturnPath,
  withReturnParam,
  type ConfirmEmailState,
} from '@/features/auth/redirect'

export function RegisterPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const session = useCurrentUser()
  const returnTo = safeReturnPath(params.get(RETURN_PARAM))

  if (session.data) return <Navigate to={returnTo} replace />

  return (
    <section className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-bold">Criar conta</h1>
      {/* O cadastro não entra: a conta só tem sessão depois de confirmar o e-mail com o código. O replace
          tira o formulário do histórico (voltar a ele cadastraria a mesma conta de novo). */}
      <RegisterForm
        onSuccess={(user) => {
          const state: ConfirmEmailState = { userName: user.userName, reason: 'registered' }
          void navigate(withReturnParam(CONFIRM_EMAIL_PATH, returnTo), { replace: true, state })
        }}
      />
      <p className="text-sm">
        Já tem conta?{' '}
        <Link
          to={withReturnParam(LOGIN_PATH, returnTo)}
          className="text-blue-700 underline dark:text-blue-400"
        >
          Entrar
        </Link>
      </p>
    </section>
  )
}
