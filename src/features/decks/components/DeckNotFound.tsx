import { Link, useLocation } from 'react-router'
import { useCurrentUser } from '@/features/auth/queries'
import { loginPathFor } from '@/features/auth/redirect'

/** 404 do deck: não existe, foi excluído ou é privado de outra pessoa (a API não diz qual). */
export function DeckNotFound() {
  const session = useCurrentUser()
  const location = useLocation()
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">Deck não encontrado</h1>
      <p>Ele pode ter sido excluído ou ser privado.</p>
      {session.isSuccess && !session.data && (
        <p>
          Se o deck é seu,{' '}
          <Link
            to={loginPathFor(location.pathname)}
            className="text-blue-700 underline dark:text-blue-400"
          >
            entre na sua conta
          </Link>{' '}
          para vê-lo.
        </p>
      )}
      <Link to="/comunidade" className="inline-block text-blue-700 underline dark:text-blue-400">
        Ver os decks da comunidade
      </Link>
    </section>
  )
}
