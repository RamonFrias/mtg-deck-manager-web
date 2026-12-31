import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { authApi, type User } from '@/features/auth/api'

export const currentUserKey = ['auth', 'me'] as const

/** Sessão atual: o usuário logado, ou null quando não há sessão. */
export function useCurrentUser() {
  return useQuery({ queryKey: currentUserKey, queryFn: authApi.me })
}

// Mostra o novo estado na hora (sem piscar o "deslogado") e confirma com a API em seguida.
function setSession(client: QueryClient, user: User | null) {
  client.setQueryData(currentUserKey, user)
  return client.invalidateQueries({ queryKey: currentUserKey })
}

// Ao entrar, o que foi buscado sem sessão fica velho: um deck público visto deslogado voltava com
// isOwner false (sem Editar/Excluir) até a próxima busca.
function enterSession(client: QueryClient, user: User) {
  void client.invalidateQueries({ predicate: (query) => query.queryKey[0] !== currentUserKey[0] })
  return setSession(client, user)
}

export function useLogin() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: (user) => enterSession(client, user),
  })
}

/** Cadastro não entra: a conta só tem sessão depois de confirmar o e-mail (`useConfirmEmail`). */
export function useRegister() {
  return useMutation({ mutationFn: authApi.register })
}

/** Confirma o e-mail com o código; a API já grava o cookie, então aqui é como um login. */
export function useConfirmEmail() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: authApi.confirmEmail,
    onSuccess: (user) => enterSession(client, user),
  })
}

export function useResendConfirmation() {
  return useMutation({ mutationFn: authApi.resendConfirmation })
}

/**
 * `leave` sai da tela atual ANTES de a sessão virar null: senão uma rota protegida ainda montada vê o
 * "deslogado", o RequireAuth manda para /entrar?voltar=... e essa entrada fica no histórico (o Voltar do
 * navegador cairia no login).
 */
export function useLogout(leave?: () => void | Promise<void>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: authApi.logout,
    onSuccess: async () => {
      await leave?.()
      // Tira do cache o que foi buscado com a sessão anterior (decks privados, por exemplo).
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== currentUserKey[0] })
      return setSession(client, null)
    },
  })
}
