import { create } from 'zustand'
import { authApi } from '../api/endpoints'
import { saveTokens, clearTokens } from '../api/client'
import type { User } from '../types'

interface AuthState {
  user: User | null
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  register: (login: string, password: string) => Promise<void>
  logout: () => Promise<void>
  fetchMe: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,

  login: async (username, password) => {
    const { data } = await authApi.login(username, password)
    saveTokens(data.access_token, data.refresh_token)
    const me = await authApi.me()
    set({ user: me.data })
  },

  register: async (login, password) => {
    await authApi.register(login, password)
    // Auto-login after register
    const { data } = await authApi.login(login, password)
    saveTokens(data.access_token, data.refresh_token)
    const me = await authApi.me()
    set({ user: me.data })
  },

  logout: async () => {
    const refresh = localStorage.getItem('refresh_token')
    if (refresh) await authApi.logout(refresh).catch(() => {})
    clearTokens()
    set({ user: null })
  },

  fetchMe: async () => {
    const token = localStorage.getItem('access_token')
    if (!token) return
    try {
      set({ loading: true })
      const { data } = await authApi.me()
      set({ user: data })
    } catch {
      clearTokens()
    } finally {
      set({ loading: false })
    }
  },
}))
