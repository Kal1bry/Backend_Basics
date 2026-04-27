import api from './client'
import type { Chat, ChatDetail, Message, TokenResponse, User } from '../types'

// Auth
export const authApi = {
  register: (login: string, password: string) =>
    api.post<User>('/auth/register', { login, password }),

  login: (username: string, password: string) =>
    api.post<TokenResponse>('/auth/login', { username, password }),

  refresh: (refresh_token: string) =>
    api.post<TokenResponse>('/auth/refresh', { refresh_token }),

  logout: (refresh_token: string) =>
    api.post('/auth/logout', { refresh_token }),

  me: () => api.get<User>('/auth/me'),

  githubUrl: () => '/api/v1/auth/github',
}

// Chats
export const chatApi = {
  list: () => api.get<Chat[]>('/chats'),

  create: (title = 'New Chat') => api.post<Chat>('/chats', { title }),

  get: (id: number) => api.get<ChatDetail>(`/chats/${id}`),

  updateTitle: (id: number, title: string) =>
    api.patch<Chat>(`/chats/${id}`, { title }),

  delete: (id: number) => api.delete(`/chats/${id}`),

  ask: (chatId: number, message: string) =>
    api.post<Message>(`/chats/${chatId}/ask`, { message }),

  streamUrl: (chatId: number, message: string) =>
    `/api/v1/chats/${chatId}/stream?message=${encodeURIComponent(message)}&` +
    `_token=${localStorage.getItem('access_token') ?? ''}`,
}
