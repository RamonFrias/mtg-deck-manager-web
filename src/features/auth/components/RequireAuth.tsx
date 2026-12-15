import { Navigate, Outlet, useLocation } from 'react-router'
import { Button } from '@/components/Button'
import { useCurrentUser } from '@/features/auth/queries'
import { loginPathFor } from '@/features/auth/redirect'

/** Rotas que exigem login ficam dentro deste layout. Sem sessão, manda para /entrar guardando a volta. */
export function RequireAuth() {
  const session = useCurrentUser()
  const location = useLocation()

  if (session.isPending) {
    return <p role="status">Verificando sua sessão...</p>
  }
  if (session.isError) {
    return (
      <div className="space-y-3">
        <p role="alert">Não foi possível verificar sua sessão.</p>
        <Button variant="secondary" onClick={() => void session.refetch()}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (!session.data) {
    return <Navigate to={loginPathFor(location.pathname)} replace />
  }
  return <Outlet />
}
