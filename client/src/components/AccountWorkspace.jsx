import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import Workspace from './Workspace.jsx'
import { api } from '../services/api.js'
import { useRealtime } from '../services/socket.js'
import { useResource } from '../services/useResource.js'

export function ResourceState({ error, loading, reload }) {
  if (loading) return <p className="resource-state" role="status">Loading…</p>
  if (!error) return null
  return <div className="resource-state" role="alert"><p>{error.message}</p><button className="button button-secondary button-small" onClick={reload}>Try again</button></div>
}

export default function AccountWorkspace() {
  const session = useResource('/auth/me', { live: true })
  useRealtime(Boolean(session.data))
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  async function logout() {
    setError('')
    try {
      await api('/auth/logout', { method: 'POST' })
      navigate('/login', { replace: true })
    } catch (failure) {
      if (failure.status === 401) navigate('/login', { replace: true })
      else setError(failure.message)
    }
  }

  if (session.error?.status === 401) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!session.data) return <main className="simple-page"><ResourceState {...session} /></main>

  return <Workspace playgroundEnabled={session.data.playgroundEnabled} user={user ?? session.data.user} onLogout={logout} error={error} onUserUpdate={setUser} />
}
