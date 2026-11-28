import { useState, type FormEvent } from 'react'
import type { Room, Tenant } from '../../lib/types'
import { checkIn, pesanKos } from './api'
import BidangKontrak from './BidangKontrak'
import type { NilaiKontrak } from './tipe'
import { hariIni, normalisasiWa, uraiKontrak, waValid } from './util'

const BARU = '__baru__'

interface Props {
  kampungId: string
  kamar: Room[]
  penghuni: Tenant[]
  /** Kamar yang sudah dipilih (check-in dari kartu kamar). */
  roomId?: string
  /** Penghuni yang sudah dipilih (check-in dari detail penghuni). */
  tenantId?: string
  onSelesai: () => void
  onBatal: () => void
}

/** Alur check-in: pilih penghuni (atau buat baru), pilih kamar kosong, isi kontrak. */
export default function FormCheckIn({ kampungId, kamar, penghuni, roomId, tenantId, onSelesai, onBatal }: Props) {
  const kamarKosong = kamar.filter((k) => k.status === 'kosong')
  // Penghuni yang boleh check-in: belum menempati kamar mana pun.
  const kandidat = penghuni.filter((p) => !(p.status === 'aktif' && p.room_id))

  const [pilih, setPilih] = useState<string>(tenantId ?? (kandidat.length === 0 ? BARU : ''))
  const [nama, setNama] = useState('')
  const [wa, setWa] = useState('')
  const [kontrak, setKontrak] = useState<NilaiKontrak>({
    roomId: roomId ?? '',
    tanggalMulai: hariIni(),
    tanggalSelesai: '',
    harga: String(kamar.find((k) => k.id === roomId)?.harga_bulanan ?? ''),
    deposit: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)

  async function simpan(e: FormEvent) {
    e.preventDefault()
    if (!pilih) {
      setError('Pilih penghuni, atau tambah penghuni baru.')
      return
    }
    let tenantBaru: { nama: string; no_hp: string | null } | undefined
    if (pilih === BARU) {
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
      tenantBaru = { nama: namaBersih, no_hp: waBersih ? normalisasiWa(waBersih) : null }
    }
    const hasil = uraiKontrak(kontrak)
    if (typeof hasil === 'string') {
      setError(hasil)
      return
    }

    setMenyimpan(true)
    setError(null)
    try {
      await checkIn({
        kampungId,
        roomId: hasil.roomId,
        tenantId: pilih === BARU ? undefined : pilih,
        tenantBaru,
        tanggalMulai: hasil.tanggalMulai,
        tanggalSelesai: hasil.tanggalSelesai,
        hargaBulanan: hasil.hargaBulanan,
        deposit: hasil.deposit,
      })
      onSelesai()
    } catch (err) {
      setError(pesanKos(err))
    } finally {
      setMenyimpan(false)
    }
  }

  if (kamarKosong.length === 0) {
    return (
      <div className="kos-kosong">
        <p>Tidak ada kamar kosong untuk check-in.</p>
        <button type="button" className="btn btn--sekunder" onClick={onBatal}>
          Tutup
        </button>
      </div>
    )
  }

  return (
    <form className="kos-form" onSubmit={simpan}>
      <label>
        Penghuni
        <select value={pilih} disabled={Boolean(tenantId)} onChange={(e) => setPilih(e.target.value)}>
          <option value="">Pilih penghuni…</option>
          {kandidat.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nama}
              {p.status === 'keluar' ? ' (sudah keluar)' : ''}
            </option>
          ))}
          <option value={BARU}>+ Penghuni baru</option>
        </select>
      </label>

      {pilih === BARU && (
        <>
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
        </>
      )}

      <BidangKontrak
        nilai={kontrak}
        onUbah={(p) => setKontrak((k) => ({ ...k, ...p }))}
        kamarKosong={kamarKosong}
        kamarTerkunci={Boolean(roomId)}
      />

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
          {menyimpan ? 'Memproses…' : 'Check-in'}
        </button>
      </div>
    </form>
  )
}
