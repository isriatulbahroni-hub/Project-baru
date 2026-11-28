import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { pesanError } from '../../lib/errors'
import { useAuth } from './AuthContext'

type Mode = 'masuk' | 'daftar'

export default function LoginPage() {
  const { user, loading } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<Mode>('masuk')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const tujuan = (location.state as { dari?: string } | null)?.dari ?? '/'
  if (!loading && user) return <Navigate to={tujuan} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (mode === 'masuk') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        if (!data.session) setInfo('Pendaftaran berhasil. Cek email kamu untuk konfirmasi.')
      }
    } catch (err) {
      setError(pesanError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <h1>Kampung Master</h1>
      <p className="auth__sub">Kelola kos dengan seru.</p>

      {!isSupabaseConfigured && (
        <p className="alert alert--warn">
          Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env.
        </p>
      )}

      <form onSubmit={onSubmit} className="auth__form">
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Kata sandi
          <input
            type="password"
            autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <p className="alert alert--error" role="alert">{error}</p>}
        {info && <p className="alert alert--info">{info}</p>}
        <button type="submit" className="btn" disabled={busy}>
          {busy ? 'Memproses…' : mode === 'masuk' ? 'Masuk' : 'Daftar'}
        </button>
      </form>

      <button
        type="button"
        className="btn btn--link"
        onClick={() => {
          setMode(mode === 'masuk' ? 'daftar' : 'masuk')
          setError(null)
          setInfo(null)
        }}
      >
        {mode === 'masuk' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}
      </button>
    </main>
  )
}
