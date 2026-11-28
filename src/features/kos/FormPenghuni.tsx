import { useState, type FormEvent } from 'react'
import type { Room, Tenant } from '../../lib/types'
import { buatPenghuni, checkIn, pesanKos, ubahPenghuni } from './api'
import BidangKontrak from './BidangKontrak'
import type { NilaiKontrak } from './tipe'
import { hariIni, normalisasiWa, uraiKontrak, waValid } from './util'

interface Props {
  kampungId: string
  /** Isi untuk mengubah penghuni; kosongkan untuk menambah penghuni baru. */
  penghuni?: Tenant
  kamar: Room[]
  onSelesai: () => void
  onBatal: () => void
}

export default function FormPenghuni({ kampungId, penghuni, kamar, onSelesai, onBatal }: Props) {
  const [nama, setNama] = useState(penghuni?.nama ?? '')
  const [wa, setWa] = useState(penghuni?.no_hp ?? '')
  const [tempatkan, setTempatkan] = useState(false)
  const [kontrak, setKontrak] = useState<NilaiKontrak>({
    roomId: '',
    tanggalMulai: hariIni(),
    tanggalSelesai: '',
    harga: '',
    deposit: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)

  const kamarKosong = kamar.filter((k) => k.status === 'kosong')

  async function simpan(e: FormEvent) {
    e.preventDefault()
    const namaBersih = nama.trim()
    const waBersih = wa.trim()
    if (!namaBersih) {
      setError('Nama penghuni wajib diisi.')
      return
    }
    if (waBersih && !waValid(waBersih)) {
      setError('Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.')
      return
    }
    const input = { nama: namaBersih, no_hp: waBersih ? normalisasiWa(waBersih) : null }

    const langsungMasuk = !penghuni && tempatkan
    const hasilKontrak = langsungMasuk ? uraiKontrak(kontrak) : null
    if (typeof hasilKontrak === 'string') {
      setError(hasilKontrak)
      return
    }

    setMenyimpan(true)
    setError(null)
    try {
      if (penghuni) {
        await ubahPenghuni(penghuni.id, input)
      } else if (hasilKontrak) {
        await checkIn({
          kampungId,
          roomId: hasilKontrak.roomId,
          tenantBaru: input,
          tanggalMulai: hasilKontrak.tanggalMulai,
          tanggalSelesai: hasilKontrak.tanggalSelesai,
          hargaBulanan: hasilKontrak.hargaBulanan,
          deposit: hasilKontrak.deposit,
        })
      } else {
        await buatPenghuni(kampungId, input)
      }
      onSelesai()
    } catch (err) {
      setError(pesanKos(err))
    } finally {
      setMenyimpan(false)
    }
  }

  return (
    <form className="kos-form" onSubmit={simpan}>
      <label>
        Nama penghuni
        <input value={nama} onChange={(e) => setNama(e.target.value)} required />
      </label>
      <label>
        Nomor WhatsApp
        <input
          type="tel"
          inputMode="tel"
          value={wa}
          onChange={(e) => setWa(e.target.value)}
          placeholder="0812 3456 7890"
        />
      </label>

      {!penghuni && (
        <>
          <label className="kos-form__cek">
            <input
              type="checkbox"
              checked={tempatkan}
              onChange={(e) => setTempatkan(e.target.checked)}
              disabled={kamarKosong.length === 0}
            />
            Langsung check-in ke kamar
          </label>
          {kamarKosong.length === 0 && <p className="kos-teks-kecil">Belum ada kamar kosong.</p>}
          {tempatkan && (
            <BidangKontrak
              nilai={kontrak}
              onUbah={(p) => setKontrak((k) => ({ ...k, ...p }))}
              kamarKosong={kamarKosong}
            />
          )}
        </>
      )}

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
          {menyimpan ? 'Menyimpan…' : penghuni ? 'Simpan perubahan' : tempatkan ? 'Simpan & check-in' : 'Simpan penghuni'}
        </button>
      </div>
    </form>
  )
}
