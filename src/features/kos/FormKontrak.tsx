import { useState, type FormEvent } from 'react'
import type { Lease } from '../../lib/types'
import { pesanKos, ubahKontrak } from './api'
import BidangKontrak from './BidangKontrak'
import type { NilaiKontrak } from './tipe'
import { uraiKontrak } from './util'

interface Props {
  kontrak: Lease
  onSelesai: () => void
  onBatal: () => void
}

/** Ubah kontrak sewa yang sudah ada (tanggal, harga, deposit). Pindah kamar dilakukan lewat check-out lalu check-in. */
export default function FormKontrak({ kontrak, onSelesai, onBatal }: Props) {
  const [nilai, setNilai] = useState<NilaiKontrak>({
    roomId: kontrak.room_id,
    tanggalMulai: kontrak.tanggal_mulai.slice(0, 10),
    tanggalSelesai: kontrak.tanggal_selesai ? kontrak.tanggal_selesai.slice(0, 10) : '',
    harga: String(kontrak.harga_bulanan),
    deposit: String(kontrak.deposit),
  })
  const [error, setError] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)

  async function simpan(e: FormEvent) {
    e.preventDefault()
    const hasil = uraiKontrak(nilai, false)
    if (typeof hasil === 'string') {
      setError(hasil)
      return
    }
    setMenyimpan(true)
    setError(null)
    try {
      await ubahKontrak(kontrak.id, {
        tanggal_mulai: hasil.tanggalMulai,
        tanggal_selesai: hasil.tanggalSelesai,
        harga_bulanan: hasil.hargaBulanan,
        deposit: hasil.deposit,
      })
      onSelesai()
    } catch (err) {
      setError(pesanKos(err))
    } finally {
      setMenyimpan(false)
    }
  }

  return (
    <form className="kos-form" onSubmit={simpan}>
      <BidangKontrak nilai={nilai} onUbah={(p) => setNilai((n) => ({ ...n, ...p }))} tanpaKamar />
      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      <div className="kos-form__aksi">
        <button type="button" className="btn btn--sekunder" onClick={onBatal} disabled={menyimpan}>
          Batal
        </button>
        <button type="submit" className="btn" disabled={menyimpan}>
          {menyimpan ? 'Menyimpan…' : 'Simpan kontrak'}
        </button>
      </div>
    </form>
  )
}
