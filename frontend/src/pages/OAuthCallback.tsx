import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { saveTokens } from '../api/client'
import { useAuthStore } from '../stores/authStore'

export default function OAuthCallback() {
  const navigate = useNavigate()
  const fetchMe = useAuthStore((s) => s.fetchMe)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const access = params.get('access_token')
    const refresh = params.get('refresh_token')
    if (access && refresh) {
      saveTokens(access, refresh)
      fetchMe().then(() => navigate('/chat', { replace: true }))
    } else {
      navigate('/login', { replace: true })
    }
  }, [])

  return <div style={{ color: '#fff', padding: 32 }}>Signing you in…</div>
}
