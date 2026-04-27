import { create } from 'zustand'
import { chatApi } from '../api/endpoints'
import type { Chat, ChatDetail, Message } from '../types'

interface ChatState {
  chats: Chat[]
  activeChat: ChatDetail | null
  streaming: boolean
  streamingContent: string

  fetchChats: () => Promise<void>
  selectChat: (id: number) => Promise<void>
  createChat: (title?: string) => Promise<Chat>
  deleteChat: (id: number) => Promise<void>
  sendMessage: (chatId: number, message: string) => Promise<void>
  sendMessageStream: (chatId: number, message: string) => Promise<void>
}

export const useChatStore = create<ChatState>((set, get) => ({
  chats: [],
  activeChat: null,
  streaming: false,
  streamingContent: '',

  fetchChats: async () => {
    const { data } = await chatApi.list()
    set({ chats: data })
  },

  selectChat: async (id) => {
    const { data } = await chatApi.get(id)
    set({ activeChat: data })
  },

  createChat: async (title = 'New Chat') => {
    const { data } = await chatApi.create(title)
    set((s) => ({ chats: [data, ...s.chats] }))
    return data
  },

  deleteChat: async (id) => {
    await chatApi.delete(id)
    set((s) => ({
      chats: s.chats.filter((c) => c.id !== id),
      activeChat: s.activeChat?.id === id ? null : s.activeChat,
    }))
  },

  sendMessage: async (chatId, message) => {
    // Optimistic user bubble
    const userMsg: Message = {
      id: Date.now(),
      role: 'user',
      content: message,
      created_at: new Date().toISOString(),
    }
    set((s) => ({
      activeChat: s.activeChat
        ? { ...s.activeChat, messages: [...s.activeChat.messages, userMsg] }
        : s.activeChat,
    }))
    const { data: reply } = await chatApi.ask(chatId, message)
    set((s) => ({
      activeChat: s.activeChat
        ? { ...s.activeChat, messages: [...s.activeChat.messages, reply] }
        : s.activeChat,
    }))
  },

  sendMessageStream: async (chatId, message) => {
    const userMsg: Message = {
      id: Date.now(),
      role: 'user',
      content: message,
      created_at: new Date().toISOString(),
    }
    set((s) => ({
      streaming: true,
      streamingContent: '',
      activeChat: s.activeChat
        ? { ...s.activeChat, messages: [...s.activeChat.messages, userMsg] }
        : s.activeChat,
    }))

    const url = chatApi.streamUrl(chatId, message)
    const es = new EventSource(url)
    let full = ''

    es.onmessage = (e) => {
      if (e.data === '[DONE]') {
        es.close()
        const assistantMsg: Message = {
          id: Date.now() + 1,
          role: 'assistant',
          content: full,
          created_at: new Date().toISOString(),
        }
        set((s) => ({
          streaming: false,
          streamingContent: '',
          activeChat: s.activeChat
            ? { ...s.activeChat, messages: [...s.activeChat.messages, assistantMsg] }
            : s.activeChat,
        }))
        return
      }
      full += e.data
      set({ streamingContent: full })
    }

    es.onerror = () => {
      es.close()
      set({ streaming: false, streamingContent: '' })
    }
  },
}))
