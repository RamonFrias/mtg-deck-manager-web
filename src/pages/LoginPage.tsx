import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { LoginForm } from '@/features/auth/components/LoginForm'
import { useCurrentUser } from '@/features/auth/queries'
import {
  CONFIRM_EMAIL_PATH,
  REGISTER_PATH,
  RETURN_PARAM,
  safeReturnPath,
  withReturnParam,
  type ConfirmEmailState,
} from '@/features/auth/redirect'

export function LoginPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const session = useCurrentUser()
  const returnTo = safeReturnPath(params.get(RETURN_PARAM))

  // Quem já está logado não precisa da tela de login.
  if (session.data) return <Navigate to={returnTo} replace />

  return (
    <section className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-bold">Entrar</h1>
      <LoginForm
        onSuccess={() => navigate(returnTo, { replace: true })}
        onEmailNotConfirmed={(userName) => {
          const state: ConfirmEmailState = { userName, reason: 'login' }
          void navigate(withReturnParam(CONFIRM_EMAIL_PATH, returnTo), { state })
        }}
      />
      <p className="text-sm">
        Não tem conta?{' '}
        <Link
          to={withReturnParam(REGISTER_PATH, returnTo)}
          className="text-blue-700 underline dark:text-blue-400"
        >
          Cadastre-se
        </Link>
      </p>
    </section>
  )
}
