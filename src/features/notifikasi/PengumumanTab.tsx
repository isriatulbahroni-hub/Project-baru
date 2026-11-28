import { useState, type FormEvent } from 'react'
import { pesanError } from '../../lib/errors'
import { ambilPengumuman, buatPengumuman, hapusPengumuman } from './api'
import { useMuat } from './hooks'
import { waktuLengkap } from './util'

interface Props {
  kampungId: string
  userId: string
  bisaMenulis: boolean
}

export default function PengumumanTab({ kampungId, userId, bisaMenulis }: Props) {
  const daftar = useMuat(() => ambilPengumuman(kampungId), kampungId)
  const [judul, setJudul] = useState('')
  const [isi, setIsi] = useState('')
  const [menyimpan, setMenyimpan] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)

  async function kirim(e: FormEvent) {
    e.preventDefault()
    if (!judul.trim() || !isi.trim()) {
      setGalat('Judul dan isi pengumuman wajib diisi.')
      return
    }
    setMenyimpan(true)
    setGalat(null)
    try {
      await buatPengumuman({ kampungId, authorId: userId, judul: judul.trim(), isi: isi.trim() })
      setJudul('')
      setIsi('')
      daftar.muatUlang()
    } catch (err) {
      setGalat(pesanError(err, 'Pengumuman gagal dikirim. Coba lagi.'))
    } finally {
      setMenyimpan(false)
    }
  }

  async function hapus(id: string) {
    if (!window.confirm('Hapus pengumuman ini?')) return
    setGalat(null)
    try {
      await hapusPengumuman(id)
      daftar.muatUlang()
    } catch (err) {
      setGalat(pesanError(err, 'Pengumuman gagal dihapus.'))
    }
  }

  return (
    <section className="notif-bagian">
      {bisaMenulis && (
        <form className="notif-kartu" onSubmit={(e) => void kirim(e)}>
          <label className="notif-field">
            <span>Judul</span>
            <input value={judul} maxLength={120} onChange={(e) => setJudul(e.target.value)} placeholder="Mis. Air mati Sabtu pagi" />
          </label>
          <label className="notif-field">
            <span>Isi pengumuman</span>
            <textarea rows={4} value={isi} maxLength={2000} onChange={(e) => setIsi(e.target.value)} />
          </label>
          <button type="submit" className="btn" disabled={menyimpan}>
            {menyimpan ? 'Mengirim…' : 'Kirim ke penghuni'}
          </button>
        </form>
      )}

      {galat && <p className="alert alert--error">{galat}</p>}
      {daftar.loading && <p className="notif-kecil">Memuat pengumuman…</p>}
      {daftar.error && (
        <p className="alert alert--error">
          {daftar.error}{' '}
          <button type="button" className="btn btn--link" onClick={daftar.muatUlang}>
            Coba lagi
          </button>
        </p>
      )}
      {daftar.data && daftar.data.length === 0 && (
        <p className="alert alert--info">{bisaMenulis ? 'Belum ada pengumuman. Tulis yang pertama di atas.' : 'Belum ada pengumuman dari pemilik.'}</p>
      )}
      {daftar.data?.map((p) => (
        <article key={p.id} className="notif-kartu">
          <header className="notif-kepala">
            <strong>{p.judul}</strong>
            <span className="notif-kecil">{waktuLengkap(p.created_at)}</span>
          </header>
          <p className="notif-isi">{p.isi}</p>
          {bisaMenulis && (
            <button type="button" className="btn btn--link" onClick={() => void hapus(p.id)}>
              Hapus
            </button>
          )}
        </article>
      ))}
    </section>
  )
}
