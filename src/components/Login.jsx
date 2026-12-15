import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { api } from '../store'

export default function Login({ demoOnly = false, onSuccess }) {
  const dispatch = useDispatch()
  const users = useSelector((s) => s.users)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (!demoOnly) dispatch(api.users.fetchAll()) }, [demoOnly, dispatch])
  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true)
    if (demoOnly) {
      if (username === 'admin' && password === 'Admin@123') onSuccess('admin')
      else setError('Invalid username or password.')
      setBusy(false); return
    }
    const match = users.items.find((user) => user.username === username && user.password === password)
    if (match) onSuccess(match.username)
    else if (users.status === 'loading') setError('Loading login users. Please try again.')
    else if (users.status === 'error') setError('Could not connect to the Users Google Sheet.')
    else setError('Invalid username or password.')
    setBusy(false)
  }
  return <main className="login-page"><section className="login-card"><img src="/logo-light.png" alt="SmartPOS" /><h1>SmartPOS Login</h1><p>{demoOnly ? 'Demo access' : 'Sign in to continue'}</p><form onSubmit={submit}><label>Username<input required autoFocus value={username} onChange={(e) => setUsername(e.target.value)} /></label><label>Password<input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>{error && <p className="login-error">{error}</p>}<button className="btn primary full" disabled={busy}>{busy ? 'Checking…' : 'Login'}</button></form></section></main>
}
