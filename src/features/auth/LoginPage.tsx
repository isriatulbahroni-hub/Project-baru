import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { pesanError } from '../../lib/errors'
import { useAuth } from './AuthContext'
import TombolMata from './TombolMata'
import './auth.css'

type Mode = 'masuk' | 'daftar' | 'lupa'

const TEKS: Record<Mode, { judul: string; sub: string }> = {
  masuk: { judul: 'Selamat datang kembali', sub: 'Masuk untuk mengelola kosmu.' },
  daftar: { judul: 'Buat akun baru', sub: 'Mulai kelola kos dengan cara yang lebih cerdas.' },
  lupa: { judul: 'Lupa kata sandi?', sub: 'Masukkan emailmu, kami kirim tautan untuk membuat yang baru.' },
}

/** Tautan ke kotak masuk sesuai penyedia email; jika tidak dikenal, buka aplikasi email bawaan. */
function tautanEmail(email: string): string {
  const domain = email.split('@')[1]?.toLowerCase() ?? ''
  if (domain === 'gmail.com' || domain === 'googlemail.com') return 'https://mail.google.com/mail/u/0/#inbox'
  if (/^(outlook|hotmail|live|msn)\./.test(domain)) return 'https://outlook.live.com/mail/0/inbox'
  if (/^yahoo\./.test(domain) || domain === 'ymail.com') return 'https://mail.yahoo.com/'
  if (domain === 'icloud.com' || domain === 'me.com') return 'https://www.icloud.com/mail'
  return 'mailto:'
}

export default function LoginPage() {
  const { user, loading, pemulihan } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<Mode>('masuk')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [ulang, setUlang] = useState('')
  const [lihat, setLihat] = useState(false)
  const [terdaftar, setTerdaftar] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const tujuan = (location.state as { dari?: string } | null)?.dari ?? '/'
  if (!loading && user) return <Navigate to={pemulihan ? '/atur-ulang' : tujuan} replace />

  function ganti(m: Mode) {
    setMode(m)
    setUlang('')
    setTerdaftar(false)
    setError(null)
    setInfo(null)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (mode === 'masuk') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else if (mode === 'daftar') {
        if (password !== ulang) {
          setError('Kedua kata sandi belum sama.')
          return
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) setTerdaftar(true)
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/atur-ulang`,
        })
        if (error) throw error
        setInfo('Jika email terdaftar, tautan untuk membuat kata sandi baru sudah dikirim. Cek kotak masuk atau spam.')
      }
    } catch (err) {
      setError(pesanError(err))
    } finally {
      setBusy(false)
    }
  }

  const perluSandi = mode === 'masuk' || mode === 'daftar'
  const labelTombol = busy
    ? 'Memproses…'
    : mode === 'masuk'
      ? 'Masuk'
      : mode === 'daftar'
        ? 'Buat akun'
        : 'Kirim tautan'
  const sukses = mode === 'daftar' && terdaftar

  return (
    <main className="mw">
      <div className="mw__glow" aria-hidden="true" />
      <div className="mw__bingkai">
        <section className="mw__kartu">
          <div className="mw__logo" aria-hidden="true">KM</div>
          <p className="mw__merek">Kampung Master</p>

          {sukses ? (
            <>
              <h1 className="mw__judul">Cek emailmu</h1>
              <p className="mw__sub">
                Pendaftaran berhasil. Kami mengirim tautan aktivasi ke <strong>{email}</strong>. Buka emailmu lalu
                ketuk tautannya.
              </p>
              <a
                className="mw__tombol"
                href={tautanEmail(email)}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.55rem' }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2.5" />
                  <path d="M3.5 7.5l8.5 6 8.5-6" />
                </svg>
                Buka email
              </a>
              <div className="mw__kaki">
                <button type="button" className="mw__tautan" onClick={() => ganti('masuk')}>
                  Sudah aktivasi? <strong>Masuk</strong>
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="mw__judul">{TEKS[mode].judul}</h1>
              <p className="mw__sub">{TEKS[mode].sub}</p>

              {!isSupabaseConfigured && (
                <p className="mw__alert mw__alert--peringatan">Konfigurasi aplikasi belum lengkap. Periksa file .env.</p>
              )}

              <form onSubmit={onSubmit} className="mw__form">
                <label className="mw__medan">
                  <span>Email</span>
                  <input
                    className="mw__input"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="nama@email.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>

                {perluSandi && (
                  <label className="mw__medan">
                    <span>Kata sandi</span>
                    <div className="mw__kolom">
                      <input
                        className="mw__input"
                        type={lihat ? 'text' : 'password'}
                        autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'}
                        placeholder="Minimal 6 karakter"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <TombolMata tampil={lihat} onToggle={() => setLihat((v) => !v)} />
                    </div>
                  </label>
                )}

                {mode === 'daftar' && (
                  <label className="mw__medan">
                    <span>Ulangi kata sandi</span>
                    <input
                      className="mw__input"
                      type={lihat ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Ketik ulang kata sandi"
                      required
                      minLength={6}
                      value={ulang}
                      onChange={(e) => setUlang(e.target.value)}
                    />
                  </label>
                )}

                {mode === 'masuk' && (
                  <button type="button" className="mw__tautan mw__tautan--kanan" onClick={() => ganti('lupa')}>
                    Lupa kata sandi?
                  </button>
                )}

                {error && <p className="mw__alert mw__alert--galat" role="alert">{error}</p>}
                {info && <p className="mw__alert mw__alert--info" role="status">{info}</p>}

                <button type="submit" className="mw__tombol" disabled={busy}>
                  {labelTombol}
                </button>
              </form>

              <div className="mw__kaki">
                {mode === 'daftar' ? (
                  <button type="button" className="mw__tautan" onClick={() => ganti('masuk')}>
                    Sudah punya akun? <strong>Masuk</strong>
                  </button>
                ) : mode === 'lupa' ? (
                  <button type="button" className="mw__tautan" onClick={() => ganti('masuk')}>
                    Kembali ke <strong>Masuk</strong>
                  </button>
                ) : (
                  <button type="button" className="mw__tautan" onClick={() => ganti('daftar')}>
                    Belum punya akun? <strong>Daftar</strong>
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      </div>
      <p className="mw__hak">KAMPUNG MASTER · Kelola kos dengan seru.</p>
    </main>
  )
}
