import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppLayout } from '@/components/AppLayout'
import { RouteLoading } from '@/components/RouteLoading'
import { RequireAuth } from '@/features/auth/components/RequireAuth'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

// Rotas do app. Os caminhos de conta ficam em features/auth/redirect.ts.
// As telas são carregadas sob demanda (lazy): cada uma vira um arquivo .js separado no build, e quem abre o
// início não baixa o editor de deck. O início e o "não encontrada" ficam no pacote principal.

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    HydrateFallback: RouteLoading,
    children: [
      { index: true, element: <HomePage /> },
      {
        path: 'entrar',
        lazy: () => import('@/pages/LoginPage').then((m) => ({ Component: m.LoginPage })),
      },
      {
        path: 'cadastro',
        lazy: () => import('@/pages/RegisterPage').then((m) => ({ Component: m.RegisterPage })),
      },
      {
        // Pública: a conta só entra depois de confirmar o e-mail com o código.
        path: 'confirmar-email',
        lazy: () =>
          import('@/pages/ConfirmEmailPage').then((m) => ({ Component: m.ConfirmEmailPage })),
      },
      {
        path: 'comunidade',
        lazy: () => import('@/pages/CommunityPage').then((m) => ({ Component: m.CommunityPage })),
      },
      {
        // Público: qualquer um vê um deck público; o privado só o dono (para os outros, a API dá 404).
        path: 'decks/:id',
        lazy: () => import('@/pages/DeckPage').then((m) => ({ Component: m.DeckPage })),
      },
      {
        // Rotas que exigem login: sem sessão, vão para /entrar?voltar=<caminho>.
        element: <RequireAuth />,
        children: [
          {
            path: 'decks',
            lazy: () => import('@/pages/MyDecksPage').then((m) => ({ Component: m.MyDecksPage })),
          },
          {
            path: 'decks/novo',
            lazy: () => import('@/pages/NewDeckPage').then((m) => ({ Component: m.NewDeckPage })),
          },
          {
            path: 'decks/importar',
            lazy: () =>
              import('@/pages/ImportDeckPage').then((m) => ({ Component: m.ImportDeckPage })),
          },
          {
            path: 'decks/:id/editar',
            lazy: () => import('@/pages/EditDeckPage').then((m) => ({ Component: m.EditDeckPage })),
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
