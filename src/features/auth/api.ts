import { ApiError, api } from '@/lib/api'

// Contrato de /api/auth (AuthEndpoints da API, ADRs 0003, 0007 e 0008 de lá).
// A sessão é o cookie HttpOnly que a API grava: nada de token aqui.

export interface User {
  id: string
  userName: string
  email: string
}

export interface LoginRequest {
  userName: string
  password: string
}

export interface RegisterRequest {
  userName: string
  email: string
  password: string
}

export const authApi = {
  /** O usuário logado, ou null sem sessão (a API responde 401, que aqui não é erro). */
  me: async (): Promise<User | null> => {
    try {
      return await api.get<User>('/auth/me')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  },
  login: (body: LoginRequest) => api.post<User>('/auth/login', body),
  /** Cria a conta e já entra (a API grava o cookie). */
  register: (body: RegisterRequest) => api.post<User>('/auth/register', body),
  logout: () => api.post<void>('/auth/logout'),
}
