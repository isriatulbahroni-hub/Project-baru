import { useCallback, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { pesanError } from '../../lib/errors'
import { useMuatData } from '../../lib/useMuatData'
import { useAuth } from '../auth'
import { useAkses } from './AksesContext'
import { ambilTim, hapusAnggota, tambahAnggota, ubahPeranAnggota } from './api'
import { DESKRIPSI_PERAN, LABEL_PERAN, PERAN_KAMPUNG, type PeranKampung } from './izin'
import './akses.css'

type PeranUndangan = Exclude<PeranKampung, 'pemilik'>
const PERAN_UNDANGAN: PeranUndangan[] = ['pengelola', 'staf', 'teknisi', 'auditor']

function pesanTim(err: unknown): string {
  const msg = err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : ''
  const kode = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : ''
  if (kode === '23505') return 'Orang ini sudah menjadi anggota tim.'
  if (/belum ada akun/i.test(msg)) return 'Belum ada akun dengan email itu. Minta orangnya mendaftar dulu.'
  if (/minimal satu pemilik/i.test(msg)) return 'Kos harus punya minimal satu pemilik.'
  if (/hanya pemilik/i.test(msg) || kode === '42501') return 'Hanya pemilik yang boleh mengatur tim.'
  return pesanError(err, 'Gagal menyimpan. Coba lagi.')
}

/** Halaman Tim & Hak Akses (rute /tim, hanya pemilik). */
export default function TimAksesPage() {
  const { user } = useAuth()
  const { kampungAktif } = useAkses()
  const kampungId = kampungAktif?.kampungId ?? null
  const ambil = useCallback(async () => (kampungId ? ambilTim(kampungId) : []), [kampungId])
  const { data, loading, error, muatUlang } = useMuatData(ambil)

  const [email, setEmail] = useState('')
  const [peranBaru, setPeranBaru] = useState<PeranUndangan>('staf')
  const [sibuk, setSibuk] = useState(false)
  const [pesan, setPesan] = useState<{ jenis: 'ok' | 'error'; teks: string } | null>(null)

  async function jalankan(aksi: () => Promise<void>, sukses: string) {
    setSibuk(true)
    setPesan(null)
    try {
      await aksi()
      setPesan({ jenis: 'ok', teks: sukses })
      muatUlang()
    } catch (err) {
      setPesan({ jenis: 'error', teks: pesanTim(err) })
    } finally {
      setSibuk(false)
    }
  }

  function kirimTambah(e: FormEvent) {
    e.preventDefault()
    if (!kampungId || !email.trim()) return
    void jalankan(async () => {
      await tambahAnggota(kampungId, email.trim(), peranBaru)
      setEmail('')
    }, 'Anggota ditambahkan.')
  }

  if (!kampungId) return <p className="akses-info">Belum ada kos yang terhubung dengan akunmu.</p>

  return (
    <section className="akses-halaman">
      <h1>Tim &amp; Hak Akses</h1>
      <p className="akses-info">
        Atur siapa saja yang boleh membantu mengelola {kampungAktif?.namaKampung}. Perubahan tercatat di{' '}
        <Link to="/audit">Log Audit</Link>.
      </p>

      {pesan ? (
        <p className={pesan.jenis === 'ok' ? 'alert alert--info' : 'alert alert--error'} role={pesan.jenis === 'ok' ? 'status' : 'alert'}>
          {pesan.teks}
        </p>
      ) : null}

      {loading ? <p className="akses-info">Memuat…</p> : null}
      {error ? (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      ) : null}

      <ul className="akses-daftar">
        {(data ?? []).map((a) => {
          const saya = a.profileId === user?.id
          return (
            <li key={a.id} className="akses-anggota">
              <div className="akses-anggota__nama">
                <strong>{a.nama}</strong>
                {saya ? <span className="akses-label">Kamu</span> : null}
                {a.noHp ? <small>{a.noHp}</small> : null}
              </div>
              <div className="akses-anggota__aksi">
                <select
                  aria-label={`Peran ${a.nama}`}
                  value={a.peran}
                  disabled={sibuk || saya}
                  onChange={(e) => {
                    const peran = e.target.value as PeranKampung
                    void jalankan(() => ubahPeranAnggota(a.id, peran), 'Peran diperbarui.')
                  }}
                >
                  {PERAN_KAMPUNG.map((p) => (
                    <option key={p} value={p}>
                      {LABEL_PERAN[p]}
                    </option>
                  ))}
                </select>
                {saya ? null : (
                  <button
                    type="button"
                    className="btn btn--bahaya"
                    disabled={sibuk}
                    onClick={() => {
                      if (window.confirm(`Keluarkan ${a.nama} dari tim?`)) void jalankan(() => hapusAnggota(a.id), 'Anggota dikeluarkan.')
                    }}
                  >
                    Keluarkan
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <form className="akses-form" onSubmit={kirimTambah}>
        <h2>Tambah anggota</h2>
        <p className="akses-info">Orangnya harus sudah punya akun Kampung Master. Masukkan email yang dipakainya untuk mendaftar.</p>
        <label>
          <span>Email</span>
          <input type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          <span>Peran</span>
          <select value={peranBaru} onChange={(e) => setPeranBaru(e.target.value as PeranUndangan)}>
            {PERAN_UNDANGAN.map((p) => (
              <option key={p} value={p}>
                {LABEL_PERAN[p]}
              </option>
            ))}
          </select>
        </label>
        <p className="akses-info">{DESKRIPSI_PERAN[peranBaru]}</p>
        <button type="submit" className="btn" disabled={sibuk || !email.trim()}>
          {sibuk ? 'Menyimpan…' : 'Tambah'}
        </button>
      </form>

      <h2>Arti tiap peran</h2>
      <dl className="akses-peran">
        {PERAN_KAMPUNG.map((p) => (
          <div key={p}>
            <dt>{LABEL_PERAN[p]}</dt>
            <dd>{DESKRIPSI_PERAN[p]}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
