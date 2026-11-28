import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { pesanError } from '../../lib/errors'
import { useAuth } from './AuthContext'
import TombolMata from './TombolMata'
import './auth.css'

type Mode = 'masuk' | 'kode' | 'daftar' | 'lupa'
type LangkahKode = 'minta' | 'verifikasi'

const TEKS: Record<Mode, { judul: string; sub: string }> = {
  masuk: { judul: 'Selamat datang kembali', sub: 'Masuk untuk mengelola kosmu.' },
  kode: { judul: 'Masuk dengan kode', sub: 'Tanpa kata sandi. Kami kirim kode sekali pakai ke emailmu.' },
  daftar: { judul: 'Buat akun baru', sub: 'Mulai kelola kos dengan cara yang lebih cerdas.' },
  lupa: { judul: 'Lupa kata sandi?', sub: 'Masukkan emailmu, kami kirim tautan untuk membuat yang baru.' },
}

function pesanKode(err: unknown): string {
  const m = err instanceof Error ? err.message.toLowerCase() : ''
  if (m.includes('signups not allowed') || m.includes('not found')) {
    return 'Email ini belum terdaftar. Daftar dulu, ya.'
  }
  if (m.includes('expired') || m.includes('invalid')) {
    return 'Kode salah atau sudah kedaluwarsa. Minta kode baru.'
  }
  if (m.includes('rate') || m.includes('seconds')) {
    return 'Terlalu sering meminta kode. Tunggu sebentar lalu coba lagi.'
  }
  return pesanError(err)
}

export default function LoginPage() {
  const { user, loading, pemulihan } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<Mode>('masuk')
  const [langkah, setLangkah] = useState<LangkahKode>('minta')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [ulang, setUlang] = useState('')
  const [kode, setKode] = useState('')
  const [lihat, setLihat] = useState(false)
  const [jeda, setJeda] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  useEffect(() => {
    if (jeda <= 0) return
    const t = setTimeout(() => setJeda((j) => j - 1), 1000)
    return () => clearTimeout(t)
  }, [jeda])

  const tujuan = (location.state as { dari?: string } | null)?.dari ?? '/'
  if (!loading && user) return <Navigate to={pemulihan ? '/atur-ulang' : tujuan} replace />

  function ganti(m: Mode) {
    setMode(m)
    setLangkah('minta')
    setKode('')
    setUlang('')
    setError(null)
    setInfo(null)
  }

  async function kirimKode() {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false },
    })
    if (error) throw error
    setLangkah('verifikasi')
    setJeda(60)
    setInfo(`Kode sudah dikirim ke ${email}. Cek kotak masuk atau spam.`)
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
        if (!data.session) setInfo('Pendaftaran berhasil. Cek email kamu untuk mengaktifkan akun.')
      } else if (mode === 'lupa') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/atur-ulang`,
        })
        if (error) throw error
        setInfo('Jika email terdaftar, tautan untuk membuat kata sandi baru sudah dikirim. Cek kotak masuk atau spam.')
      } else if (langkah === 'minta') {
        await kirimKode()
      } else {
        const { error } = await supabase.auth.verifyOtp({ email, token: kode.trim(), type: 'email' })
        if (error) throw error
      }
    } catch (err) {
      setError(mode === 'kode' ? pesanKode(err) : pesanError(err))
    } finally {
      setBusy(false)
    }
  }

  async function kirimUlang() {
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      await kirimKode()
    } catch (err) {
      setError(pesanKode(err))
    } finally {
      setBusy(false)
    }
  }

  const verifikasi = mode === 'kode' && langkah === 'verifikasi'
  const perluSandi = mode === 'masuk' || mode === 'daftar'
  const labelTombol = busy
    ? 'Memproses…'
    : mode === 'masuk'
      ? 'Masuk'
      : mode === 'daftar'
        ? 'Buat akun'
        : mode === 'lupa'
          ? 'Kirim tautan'
          : langkah === 'minta'
            ? 'Kirim kode'
            : 'Verifikasi & masuk'

  return (
    <main className="mw">
      <div className="mw__glow" aria-hidden="true" />
      <div className="mw__bingkai">
        <section className="mw__kartu">
          <div className="mw__logo" aria-hidden="true">KM</div>
          <p className="mw__merek">Kampung Master</p>
          <h1 className="mw__judul">{TEKS[mode].judul}</h1>
          <p className="mw__sub">{TEKS[mode].sub}</p>

          {!isSupabaseConfigured && (
            <p className="mw__alert mw__alert--peringatan">Konfigurasi aplikasi belum lengkap. Periksa file .env.</p>
          )}

          {(mode === 'masuk' || mode === 'kode') && (
            <div className="mw__tabs" role="tablist" aria-label="Cara masuk">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'masuk'}
                className={mode === 'masuk' ? 'mw__tab is-aktif' : 'mw__tab'}
                onClick={() => ganti('masuk')}
              >
                Kata sandi
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'kode'}
                className={mode === 'kode' ? 'mw__tab is-aktif' : 'mw__tab'}
                onClick={() => ganti('kode')}
              >
                Kode email
              </button>
            </div>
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
                readOnly={verifikasi}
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

            {verifikasi && (
              <label className="mw__medan">
                <span>Kode dari email</span>
                <input
                  className="mw__input mw__kode"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="••••••"
                  required
                  minLength={6}
                  maxLength={8}
                  value={kode}
                  onChange={(e) => setKode(e.target.value.replace(/\D/g, ''))}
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

            {verifikasi && (
              <button type="button" className="mw__tautan" onClick={kirimUlang} disabled={busy || jeda > 0}>
                {jeda > 0 ? `Kirim ulang kode (${jeda} dtk)` : 'Kirim ulang kode'}
              </button>
            )}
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
        </section>
      </div>
      <p className="mw__hak">KAMPUNG MASTER · Kelola kos dengan seru.</p>
    </main>
  )
}
