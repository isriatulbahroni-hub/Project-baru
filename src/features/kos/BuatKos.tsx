import { useState, type FormEvent } from 'react'
import type { Kampung } from '../../lib/types'
import { useAuth } from '../auth'
import { buatKampungKos, pesanKos } from './api'

interface Props {
  onSelesai: (kampung: Kampung) => void
}

/** Tampil saat pengguna belum punya kos: buat data kos pertama. */
export default function BuatKos({ onSelesai }: Props) {
  const { user } = useAuth()
  const [nama, setNama] = useState('')
  const [alamat, setAlamat] = useState('')
  const [kota, setKota] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)

  async function simpan(e: FormEvent) {
    e.preventDefault()
    if (!user) {
      setError('Kamu belum masuk. Silakan masuk dulu.')
      return
    }
    const namaBersih = nama.trim()
    if (!namaBersih) {
      setError('Nama kos wajib diisi.')
      return
    }
    setMenyimpan(true)
    setError(null)
    try {
      const kampung = await buatKampungKos(user.id, {
        nama: namaBersih,
        alamat: alamat.trim() || null,
        kota: kota.trim() || null,
      })
      onSelesai(kampung)
    } catch (err) {
      setError(pesanKos(err))
    } finally {
      setMenyimpan(false)
    }
  }

  return (
    <div>
      <h1>Mulai kelola kos</h1>
      <p className="kos-teks-kecil">Kamu belum punya kos. Isi data kos pertamamu untuk mulai menambah kamar dan penghuni.</p>
      <form className="kos-form" onSubmit={simpan}>
        <label>
          Nama kos
          <input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Kos Melati" required />
        </label>
        <label>
          Alamat (opsional)
          <input value={alamat} onChange={(e) => setAlamat(e.target.value)} />
        </label>
        <label>
          Kota (opsional)
          <input value={kota} onChange={(e) => setKota(e.target.value)} />
        </label>
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn" disabled={menyimpan}>
          {menyimpan ? 'Menyimpan…' : 'Buat kos'}
        </button>
      </form>
    </div>
  )
}
