import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { Button } from '@/components/Button'
import { useCurrentUser, useLogout } from '@/features/auth/queries'
import { LOGIN_PATH, REGISTER_PATH } from '@/features/auth/redirect'

export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <nav
          aria-label="Principal"
          className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link to="/" className="text-lg font-semibold">
              MTG Deck Manager
            </Link>
            <MainLinks />
          </div>
          <SessionMenu />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}

const NAV_LINK = ({ isActive }: { isActive: boolean }) =>
  isActive
    ? 'font-semibold text-blue-800 underline underline-offset-4 dark:text-blue-300'
    : 'font-medium text-slate-700 hover:underline dark:text-slate-300'

/** Comunidade para todos; Meus decks só com sessão. */
function MainLinks() {
  const session = useCurrentUser()
  return (
    <ul className="flex items-center gap-4 text-sm">
      <li>
        <NavLink to="/comunidade" className={NAV_LINK}>
          Comunidade
        </NavLink>
      </li>
      {session.data && (
        <li>
          <NavLink to="/decks" end className={NAV_LINK}>
            Meus decks
          </NavLink>
        </li>
      )}
    </ul>
  )
}

function SessionMenu() {
  const session = useCurrentUser()
  const navigate = useNavigate()
  // flushSync: a troca de rota é aplicada na hora, antes de a sessão virar null (ver useLogout).
  const logout = useLogout(() => navigate('/', { flushSync: true }))

  // Enquanto confere a sessão, não mostra nada (evita piscar "Entrar" para quem está logado).
  if (session.isPending) return null

  if (session.data) {
    return (
      <div className="flex min-w-0 items-center gap-3 text-sm">
        <span className="max-w-48 truncate" title={session.data.userName}>
          Olá, <strong>{session.data.userName}</strong>
        </span>
        <Button variant="secondary" disabled={logout.isPending} onClick={() => logout.mutate()}>
          {logout.isPending ? 'Saindo...' : 'Sair'}
        </Button>
        {logout.isError && (
          <span role="alert" className="text-red-700 dark:text-red-400">
            Não foi possível sair. Tente de novo.
          </span>
        )}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-4 text-sm">
      <Link to={LOGIN_PATH} className="font-medium text-blue-700 underline dark:text-blue-400">
        Entrar
      </Link>
      <Link to={REGISTER_PATH} className="font-medium text-blue-700 underline dark:text-blue-400">
        Cadastrar
      </Link>
    </div>
  )
}
