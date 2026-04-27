import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { useChatStore } from '../stores/chatStore'

export default function ChatPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const {
    chats, activeChat, streaming, streamingContent,
    fetchChats, selectChat, createChat, deleteChat, sendMessageStream,
  } = useChatStore()

  const [input, setInput] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => { fetchChats() }, [])
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeChat?.messages, streamingContent])

  const handleNewChat = async () => {
    const chat = await createChat()
    await selectChat(chat.id)
  }

  const handleSend = async () => {
    if (!input.trim() || !activeChat || streaming) return
    const msg = input.trim()
    setInput('')
    await sendMessageStream(activeChat.id, msg)
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div style={s.layout}>
      {/* Sidebar */}
      <aside style={s.sidebar}>
        <div style={s.sidebarTop}>
          <span style={s.logo}>LLM Chat</span>
          <button style={s.newChatBtn} onClick={handleNewChat}>+ New chat</button>
        </div>
        <div style={s.chatList}>
          {chats.map((c) => (
            <div
              key={c.id}
              style={{ ...s.chatItem, ...(activeChat?.id === c.id ? s.chatItemActive : {}) }}
              onClick={() => selectChat(c.id)}
            >
              <span style={s.chatTitle}>{c.title}</span>
              <button
                style={s.deleteBtn}
                onClick={(e) => { e.stopPropagation(); deleteChat(c.id) }}
              >×</button>
            </div>
          ))}
        </div>
        <div style={s.sidebarBottom}>
          <span style={s.username}>{user?.login}</span>
          <button style={s.logoutBtn} onClick={handleLogout}>Logout</button>
        </div>
      </aside>

      {/* Main */}
      <main style={s.main}>
        {!activeChat ? (
          <div style={s.empty}>
            <p style={s.emptyText}>Select a chat or create a new one</p>
          </div>
        ) : (
          <>
            <div style={s.messages}>
              {activeChat.messages.map((msg) => (
                <div key={msg.id} style={msg.role === 'user' ? s.userBubble : s.aiBubble}>
                  <span style={s.role}>{msg.role === 'user' ? 'You' : 'AI'}</span>
                  <pre style={s.content}>{msg.content}</pre>
                </div>
              ))}
              {streaming && streamingContent && (
                <div style={s.aiBubble}>
                  <span style={s.role}>AI</span>
                  <pre style={s.content}>{streamingContent}<span style={s.cursor}>▍</span></pre>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
            <div style={s.inputRow}>
              <textarea
                style={s.textarea}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message…"
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
                }}
              />
              <button style={s.sendBtn} onClick={handleSend} disabled={streaming || !input.trim()}>
                {streaming ? '…' : '↑'}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

const s: Record<string, React.CSSProperties> = {
  layout: { display: 'flex', height: '100vh', background: '#0f0f11', color: '#e0e0e0', fontFamily: 'sans-serif' },
  sidebar: { width: 240, background: '#15151a', borderRight: '1px solid #222', display: 'flex', flexDirection: 'column' },
  sidebarTop: { padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: 10 },
  logo: { color: '#fff', fontWeight: 600, fontSize: 16 },
  newChatBtn: { background: '#5b5bd6', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 0', cursor: 'pointer', fontSize: 13 },
  chatList: { flex: 1, overflowY: 'auto', padding: '0 8px' },
  chatItem: { padding: '8px 10px', borderRadius: 8, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  chatItemActive: { background: '#2a2a35' },
  chatTitle: { fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 },
  deleteBtn: { background: 'none', border: 'none', color: '#666', cursor: 'pointer', fontSize: 16, padding: '0 4px' },
  sidebarBottom: { padding: '12px 16px', borderTop: '1px solid #222', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  username: { color: '#888', fontSize: 13 },
  logoutBtn: { background: 'none', border: '1px solid #333', borderRadius: 6, color: '#888', cursor: 'pointer', padding: '4px 10px', fontSize: 12 },
  main: { flex: 1, display: 'flex', flexDirection: 'column' },
  empty: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#444', fontSize: 15 },
  messages: { flex: 1, overflowY: 'auto', padding: '24px 32px', display: 'flex', flexDirection: 'column', gap: 16 },
  userBubble: { alignSelf: 'flex-end', maxWidth: '70%', background: '#5b5bd6', borderRadius: 12, padding: '10px 14px' },
  aiBubble: { alignSelf: 'flex-start', maxWidth: '70%', background: '#1e1e26', border: '1px solid #2a2a35', borderRadius: 12, padding: '10px 14px' },
  role: { display: 'block', fontSize: 11, fontWeight: 600, color: '#aaa', marginBottom: 4, textTransform: 'uppercase' },
  content: { margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#e0e0e0' },
  cursor: { display: 'inline-block', animation: 'blink 1s step-end infinite' },
  inputRow: { padding: '16px 24px', borderTop: '1px solid #1e1e26', display: 'flex', gap: 10, alignItems: 'flex-end' },
  textarea: {
    flex: 1, background: '#1a1a1f', border: '1px solid #2a2a30', borderRadius: 10,
    color: '#e0e0e0', fontSize: 14, padding: '10px 14px', resize: 'none', outline: 'none',
    maxHeight: 160, lineHeight: 1.5,
  },
  sendBtn: {
    background: '#5b5bd6', border: 'none', borderRadius: 10, color: '#fff',
    fontSize: 18, width: 42, height: 42, cursor: 'pointer', flexShrink: 0,
  },
}
