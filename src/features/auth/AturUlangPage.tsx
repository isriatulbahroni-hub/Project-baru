import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { pesanError } from '../../lib/errors'
import { useAuth } from './AuthContext'
import './auth.css'

/** Halaman membuat kata sandi baru setelah pengguna membuka tautan "lupa kata sandi" dari email. */
export default function AturUlangPage() {
  const { user, loading, selesaiPemulihan } = useAuth()
  const navigate = useNavigate()
  const [sandi, setSandi] = useState('')
  const [ulang, setUlang] = useState('')
  const [lihat, setLihat] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selesai, setSelesai] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (sandi.length < 6) {
      setError('Kata sandi minimal 6 karakter.')
      return
    }
    if (sandi !== ulang) {
      setError('Kedua kata sandi belum sama.')
      return
    }
    setBusy(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: sandi })
      if (error) throw error
      selesaiPemulihan()
      setSelesai(true)
    } catch (err) {
      setError(pesanError(err, 'Kata sandi gagal diubah. Coba lagi.'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="layar-tengah">Memuat…</div>

  return (
    <main className="mw">
      <div className="mw__glow" aria-hidden="true" />
      <div className="mw__bingkai">
        <section className="mw__kartu">
          <div className="mw__logo" aria-hidden="true">KM</div>
          <p className="mw__merek">Kampung Master</p>

          {selesai ? (
            <>
              <h1 className="mw__judul">Kata sandi diperbarui</h1>
              <p className="mw__sub">Akunmu aman. Kamu sudah masuk dan siap melanjutkan.</p>
              <button type="button" className="mw__tombol" onClick={() => navigate('/', { replace: true })}>
                Lanjut ke Kampung Master
              </button>
            </>
          ) : !user ? (
            <>
              <h1 className="mw__judul">Tautan tidak berlaku</h1>
              <p className="mw__sub">Tautan ini sudah kedaluwarsa atau sudah dipakai. Minta tautan baru dari halaman masuk.</p>
              <Link to="/login" className="mw__tombol mw__tombol--tautan">
                Ke halaman masuk
              </Link>
            </>
          ) : (
            <>
              <h1 className="mw__judul">Buat kata sandi baru</h1>
              <p className="mw__sub">Pilih kata sandi yang kuat dan mudah kamu ingat.</p>
              <form onSubmit={onSubmit} className="mw__form">
                <label className="mw__medan">
                  <span>Kata sandi baru</span>
                  <div className="mw__kolom">
                    <input
                      className="mw__input"
                      type={lihat ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Minimal 6 karakter"
                      required
                      minLength={6}
                      value={sandi}
                      onChange={(e) => setSandi(e.target.value)}
                    />
                    <button
                      type="button"
                      className="mw__mata"
                      onClick={() => setLihat((v) => !v)}
                      aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    >
                      {lihat ? 'Sembunyi' : 'Lihat'}
                    </button>
                  </div>
                </label>
                <label className="mw__medan">
                  <span>Ulangi kata sandi</span>
                  <input
                    className="mw__input"
                    type={lihat ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={ulang}
                    onChange={(e) => setUlang(e.target.value)}
                  />
                </label>
                {error && <p className="mw__alert mw__alert--galat" role="alert">{error}</p>}
                <button type="submit" className="mw__tombol" disabled={busy}>
                  {busy ? 'Menyimpan…' : 'Simpan kata sandi'}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
      <p className="mw__hak">KAMPUNG MASTER · Kelola kos dengan seru.</p>
    </main>
  )
}
