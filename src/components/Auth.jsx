import { useState } from 'react'
import { supabase } from '../lib/supabase'
import Logo from './Logo'

export default function Auth() {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setInfo('')
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(translate(error.message))
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: name.trim() || email.split('@')[0] } },
      })
      if (error) setError(translate(error.message))
      else if (!data.session) setInfo('Cuenta creada. Revisa tu correo para confirmarla y luego inicia sesión.')
    }
    setBusy(false)
  }

  async function reset() {
    if (!email) return setError('Escribe tu correo arriba y vuelve a tocar “Olvidé mi contraseña”.')
    setError('')
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
    if (error) setError(translate(error.message))
    else setInfo('Te enviamos un enlace para crear una nueva contraseña.')
  }

  return (
    <main className="auth">
      <section className="auth-hero">
        <Logo light />
        <h1>Que nada se eche a perder en tu cocina.</h1>
        <p>Registra lo que compras, anota cuándo vence y recibe aviso antes de que sea tarde. Cada persona de la familia tiene su propia cuenta.</p>
        <ul className="auth-points">
          <li><span className="dot fresh" /> Alimentos en buen estado</li>
          <li><span className="dot soon" /> Próximos a vencer</li>
          <li><span className="dot expired" /> Ya vencidos</li>
        </ul>
      </section>

      <section className="auth-panel">
        <form onSubmit={submit} className="auth-form">
          <h2>{mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</h2>
          <p className="muted">{mode === 'login' ? 'Entra para ver tus alimentos.' : 'Solo toma un minuto.'}</p>

          {mode === 'signup' && (
            <label className="field">
              <span>Nombre</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Heather" autoComplete="name" />
            </label>
          )}
          <label className="field">
            <span>Correo electrónico</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" autoComplete="email" />
          </label>
          <label className="field">
            <span>Contraseña</span>
            <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          </label>

          {error && <p className="notice error" role="alert">{error}</p>}
          {info && <p className="notice ok" role="status">{info}</p>}

          <button className="btn primary block" disabled={busy}>
            {busy ? 'Un momento…' : mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
          </button>

          <div className="auth-links">
            {mode === 'login' && <button type="button" className="link" onClick={reset}>Olvidé mi contraseña</button>}
            <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setInfo('') }}>
              {mode === 'login' ? 'Crear una cuenta' : 'Ya tengo cuenta'}
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}

function translate(msg) {
  if (/Invalid login credentials/i.test(msg)) return 'Correo o contraseña incorrectos.'
  if (/already registered/i.test(msg)) return 'Ese correo ya tiene una cuenta. Inicia sesión.'
  if (/Email not confirmed/i.test(msg)) return 'Falta confirmar tu correo. Revisa tu bandeja de entrada.'
  if (/Password should be/i.test(msg)) return 'La contraseña debe tener al menos 6 caracteres.'
  if (/rate limit/i.test(msg)) return 'Demasiados intentos. Espera un momento e inténtalo otra vez.'
  return msg
}
