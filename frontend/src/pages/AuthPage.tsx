import { useState, FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { authApi } from '../api/endpoints'
import { saveTokens } from '../api/client'

export default function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login: doLogin, register: doRegister } = useAuthStore()
  const navigate = useNavigate()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'login') {
        await doLogin(login, password)
      } else {
        await doRegister(login, password)
      }
      navigate('/chat')
    } catch (err: any) {
      setError(err.response?.data?.detail ?? 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>LLM Chat</h1>
        <div style={styles.tabs}>
          <button
            style={mode === 'login' ? styles.tabActive : styles.tab}
            onClick={() => setMode('login')}
          >Login</button>
          <button
            style={mode === 'register' ? styles.tabActive : styles.tab}
            onClick={() => setMode('register')}
          >Register</button>
        </div>
        <form onSubmit={handleSubmit} style={styles.form}>
          <input
            style={styles.input}
            placeholder="Username"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            autoComplete="username"
            required
          />
          <input
            style={styles.input}
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          {error && <p style={styles.error}>{error}</p>}
          <button style={styles.btn} type="submit" disabled={loading}>
            {loading ? 'Loading…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <div style={styles.divider}>or</div>
        <a href={authApi.githubUrl()} style={styles.githubBtn}>
          Sign in with GitHub
        </a>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0f0f11',
  },
  card: {
    background: '#1a1a1f',
    border: '1px solid #2a2a30',
    borderRadius: 12,
    padding: '2rem',
    width: 360,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  title: { color: '#fff', fontSize: 22, fontWeight: 500, textAlign: 'center', margin: 0 },
  tabs: { display: 'flex', gap: 8 },
  tab: {
    flex: 1, padding: '8px 0', borderRadius: 8, border: '1px solid #2a2a30',
    background: 'transparent', color: '#888', cursor: 'pointer', fontSize: 14,
  },
  tabActive: {
    flex: 1, padding: '8px 0', borderRadius: 8, border: '1px solid #5b5bd6',
    background: '#5b5bd6', color: '#fff', cursor: 'pointer', fontSize: 14, fontWeight: 500,
  },
  form: { display: 'flex', flexDirection: 'column', gap: 10 },
  input: {
    padding: '10px 12px', borderRadius: 8, border: '1px solid #2a2a30',
    background: '#111115', color: '#fff', fontSize: 14, outline: 'none',
  },
  error: { color: '#f87171', fontSize: 13, margin: 0 },
  btn: {
    padding: '10px 0', borderRadius: 8, border: 'none',
    background: '#5b5bd6', color: '#fff', fontSize: 14, fontWeight: 500,
    cursor: 'pointer', marginTop: 4,
  },
  divider: { textAlign: 'center', color: '#555', fontSize: 13 },
  githubBtn: {
    display: 'block', textAlign: 'center', padding: '10px 0', borderRadius: 8,
    border: '1px solid #2a2a30', color: '#ccc', textDecoration: 'none',
    fontSize: 14, background: '#111115',
  },
}
