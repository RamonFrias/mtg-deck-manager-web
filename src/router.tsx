import { createBrowserRouter } from 'react-router'
import { AppLayout } from '@/components/AppLayout'
import { RequireAuth } from '@/features/auth/components/RequireAuth'
import { HomePage } from '@/pages/HomePage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RegisterPage } from '@/pages/RegisterPage'

// Rotas do app. Os caminhos de conta ficam em features/auth/redirect.ts.
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'entrar', element: <LoginPage /> },
      { path: 'cadastro', element: <RegisterPage /> },
      {
        // Rotas que exigem login (decks) entram aqui: sem sessão, vão para /entrar?voltar=<caminho>.
        element: <RequireAuth />,
        children: [],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
