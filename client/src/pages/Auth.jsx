import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Brand from '../components/Brand.jsx'
import { api } from '../services/api.js'

export default function Auth({ register = false }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    if (register && body.password !== body.confirmPassword) {
      setError('Passwords must match.')
      return
    }
    setPending(true)
    try {
      await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body })
      navigate(typeof state?.from === 'string' && state.from.startsWith('/app') ? state.from : '/app', { replace: true })
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="auth-page">
      <Brand />
      <section className="auth-card">
        <h1>{register ? 'Create an account' : 'Sign in'}</h1>
        <p>{register ? 'Set up your PulseOps monitoring workspace.' : 'Open your PulseOps workspace.'}</p>
        <form onSubmit={submit}>
          {register && <label>Full name<input name="name" autoComplete="name" maxLength={100} required /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 12 : undefined} required />{register && <small>Use at least 12 characters.</small>}</label>
          {register && <label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" required /></label>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary" disabled={pending}>{pending ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={16} /></button>
        </form>
        <p>{register ? 'Already have an account?' : 'New to PulseOps?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      </section>
      <Link className="back-link" to="/demo">Explore the read-only demo</Link>
    </main>
  )
}
