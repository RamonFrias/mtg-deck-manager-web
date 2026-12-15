import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ConfirmEmailForm } from '@/features/auth/components/ConfirmEmailForm'
import { useCurrentUser } from '@/features/auth/queries'
import {
  LOGIN_PATH,
  RETURN_PARAM,
  readConfirmEmailState,
  safeReturnPath,
  withReturnParam,
} from '@/features/auth/redirect'

/** Depois de confirmar, sem um `?voltar=`, a conta vai para os decks dela. */
const AFTER_CONFIRM_PATH = '/decks'

export function ConfirmEmailPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const session = useCurrentUser()
  const returnParam = safeReturnPath(params.get(RETURN_PARAM))
  const afterConfirm = safeReturnPath(params.get(RETURN_PARAM), AFTER_CONFIRM_PATH)
  const state = readConfirmEmailState(location.state)

  // Já logado (inclusive logo depois de confirmar): segue para o destino.
  if (session.data) return <Navigate to={afterConfirm} replace />

  return (
    <section className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-bold">Confirmar e-mail</h1>
      <div className="space-y-2">
        {state?.reason === 'registered' && <p>Enviamos um código para o seu e-mail.</p>}
        {state?.reason === 'login' && (
          <p>
            Sua conta ainda não foi confirmada. Digite o código que enviamos para o seu e-mail ou
            peça um novo.
          </p>
        )}
        {!state && <p>Digite o nome de usuário e o código que enviamos para o seu e-mail.</p>}
        {state && (
          <p className="text-sm">
            Conta: <strong>{state.userName}</strong>
          </p>
        )}
      </div>
      {/* key: outro usuário (nova navegação) começa um formulário limpo. */}
      <ConfirmEmailForm
        key={state?.userName ?? ''}
        knownUserName={state?.userName}
        justSent={state?.reason === 'registered'}
        onSuccess={() => navigate(afterConfirm, { replace: true })}
      />
      <p className="text-sm">
        Já confirmou?{' '}
        <Link
          to={withReturnParam(LOGIN_PATH, returnParam)}
          className="text-blue-700 underline dark:text-blue-400"
        >
          Entrar
        </Link>
      </p>
    </section>
  )
}
