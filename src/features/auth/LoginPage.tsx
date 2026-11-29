import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { pesanError } from '../../lib/errors'
import LogoKos from '../../lib/LogoKos'
import { useAuth } from './AuthContext'
import TombolMata from './TombolMata'
import './auth.css'

type Mode = 'masuk' | 'daftar' | 'lupa'
type Langkah = 'isi' | 'kode'

const TEKS: Record<Mode, { judul: string; sub: string }> = {
  masuk: { judul: 'Selamat datang kembali', sub: 'Masuk untuk mengelola kosmu.' },
  daftar: { judul: 'Buat akun baru', sub: 'Mulai kelola kos dengan cara yang lebih cerdas.' },
  lupa: { judul: 'Lupa kata sandi?', sub: 'Masukkan emailmu, kami kirim kode untuk membuat yang baru.' },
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

function pesanKode(err: unknown): string {
  const kode = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code ?? '') : ''
  const m = err instanceof Error ? err.message.toLowerCase() : ''
  if (kode === 'otp_expired' || m.includes('expired') || m.includes('invalid')) {
    return 'Kode salah atau sudah kedaluwarsa. Minta kode baru.'
  }
  if (kode === 'over_email_send_rate_limit' || m.includes('rate') || m.includes('seconds')) {
    return 'Terlalu sering meminta kode. Tunggu sebentar lalu coba lagi.'
  }
  return pesanError(err)
}

export default function LoginPage() {
  const { user, loading, pemulihan, mulaiPemulihan, selesaiPemulihan } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<Mode>('masuk')
  const [langkah, setLangkah] = useState<Langkah>('isi')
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
    setLangkah('isi')
    setKode('')
    setUlang('')
    setError(null)
    setInfo(null)
  }

  function ubahEmail() {
    setLangkah('isi')
    setKode('')
    setError(null)
    setInfo(null)
  }

  async function kirimKode() {
    if (mode === 'daftar') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      })
      if (error) throw error
      if (data.session) return // konfirmasi email nonaktif: langsung masuk
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/atur-ulang`,
      })
      if (error) throw error
    }
    setLangkah('kode')
    setJeda(60)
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
      } else if (langkah === 'isi') {
        if (mode === 'daftar' && password !== ulang) {
          setError('Kedua kata sandi belum sama.')
          return
        }
        await kirimKode()
      } else {
        if (mode === 'lupa') mulaiPemulihan()
        const { error } = await supabase.auth.verifyOtp({
          email,
          token: kode.trim(),
          type: mode === 'daftar' ? 'signup' : 'recovery',
        })
        if (error) {
          if (mode === 'lupa') selesaiPemulihan()
          throw error
        }
      }
    } catch (err) {
      setError(mode !== 'masuk' && langkah === 'kode' ? pesanKode(err) : pesanError(err))
    } finally {
      setBusy(false)
    }
  }

  async function kirimUlang() {
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (mode === 'daftar') {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email,
          options: { emailRedirectTo: window.location.origin },
        })
        if (error) throw error
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/atur-ulang`,
        })
        if (error) throw error
      }
      setJeda(60)
      setInfo('Kode baru sudah dikirim. Cek kotak masuk atau spam.')
    } catch (err) {
      setError(pesanKode(err))
    } finally {
      setBusy(false)
    }
  }

  const langkahKode = mode !== 'masuk' && langkah === 'kode'
  const perluSandi = mode === 'masuk' || mode === 'daftar'
  const labelTombol = busy
    ? 'Memproses…'
    : mode === 'masuk'
      ? 'Masuk'
      : langkahKode
        ? 'Verifikasi'
        : mode === 'daftar'
          ? 'Buat akun'
          : 'Kirim kode'

  const judul = langkahKode ? (mode === 'daftar' ? 'Aktifkan akunmu' : 'Masukkan kode') : TEKS[mode].judul
  const sub = langkahKode
    ? `Kami mengirim kode ke ${email}. Cek kotak masuk atau spam, lalu masukkan kodenya di sini.`
    : TEKS[mode].sub

  return (
    <main className="mw">
      <div className="mw__glow" aria-hidden="true" />
      <div className="mw__bingkai">
        <section className="mw__kartu">
          <div style={{ display: 'grid', placeItems: 'center' }}>
            <LogoKos ukuran={56} />
          </div>
          <p className="mw__merek">Kos Kosan</p>
          <h1 className="mw__judul">{judul}</h1>
          <p className="mw__sub">{sub}</p>

          {!isSupabaseConfigured && (
            <p className="mw__alert mw__alert--peringatan">Konfigurasi aplikasi belum lengkap. Periksa file .env.</p>
          )}

          <form onSubmit={onSubmit} className="mw__form">
            {!langkahKode && (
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
            )}

            {perluSandi && !langkahKode && (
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

            {mode === 'daftar' && !langkahKode && (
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

            {langkahKode && (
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

            {langkahKode && (
              <>
                <a
                  className="mw__tautan"
                  href={tautanEmail(email)}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', textDecoration: 'none' }}
                >
                  <svg
                    width="18"
                    height="18"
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
                <button type="button" className="mw__tautan" onClick={kirimUlang} disabled={busy || jeda > 0}>
                  {jeda > 0 ? `Kirim ulang kode (${jeda} dtk)` : 'Kirim ulang kode'}
                </button>
              </>
            )}
          </form>

          <div className="mw__kaki">
            {langkahKode ? (
              <button type="button" className="mw__tautan" onClick={ubahEmail}>
                Salah email? <strong>Ubah</strong>
              </button>
            ) : mode === 'daftar' ? (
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
      <p className="mw__hak">KOS KOSAN · Kelola kos dengan mudah.</p>
    </main>
  )
}
