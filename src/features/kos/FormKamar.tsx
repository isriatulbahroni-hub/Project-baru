import { useState, type FormEvent } from 'react'
import type { Room, StatusKamar } from '../../lib/types'
import { buatKamar, pesanKos, ubahKamar } from './api'
import { angka, daftarFasilitas } from './util'

const FASILITAS_UMUM = [
  'AC',
  'Kipas angin',
  'Kamar mandi dalam',
  'WiFi',
  'Kasur',
  'Lemari',
  'Meja belajar',
  'Air panas',
  'Parkir motor',
]

interface Props {
  kampungId: string
  /** Isi untuk mengubah kamar; kosongkan untuk menambah kamar baru. */
  kamar?: Room
  onSelesai: () => void
  onBatal: () => void
}

export default function FormKamar({ kampungId, kamar, onSelesai, onBatal }: Props) {
  const [kode, setKode] = useState(kamar?.kode ?? '')
  const [lantai, setLantai] = useState(kamar?.lantai != null ? String(kamar.lantai) : '')
  const [harga, setHarga] = useState(kamar ? String(kamar.harga_bulanan) : '')
  const [dipilih, setDipilih] = useState<string[]>(daftarFasilitas(kamar?.fasilitas ?? null))
  const [lain, setLain] = useState('')
  const [status, setStatus] = useState<StatusKamar>(kamar?.status ?? 'kosong')
  const [error, setError] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)

  const terisi = kamar?.status === 'terisi'
  const semuaPilihan = [...FASILITAS_UMUM, ...dipilih.filter((f) => !FASILITAS_UMUM.includes(f))]

  function toggle(f: string) {
    setDipilih((d) => (d.includes(f) ? d.filter((x) => x !== f) : [...d, f]))
  }

  function tambahLain() {
    const f = lain.trim().replace(/,/g, ' ')
    if (!f) return
    setDipilih((d) => (d.some((x) => x.toLowerCase() === f.toLowerCase()) ? d : [...d, f]))
    setLain('')
  }

  async function simpan(e: FormEvent) {
    e.preventDefault()
    const kodeBersih = kode.trim()
    const hargaAngka = angka(harga)
    const lantaiAngka = lantai.trim() ? Number(lantai) : null
    if (!kodeBersih) {
      setError('Nomor kamar wajib diisi.')
      return
    }
    if (hargaAngka === null || hargaAngka <= 0) {
      setError('Harga sewa per bulan wajib diisi.')
      return
    }
    if (lantaiAngka !== null && (!Number.isInteger(lantaiAngka) || lantaiAngka < 0)) {
      setError('Lantai harus berupa angka bulat.')
      return
    }
    setMenyimpan(true)
    setError(null)
    try {
      const input = {
        kode: kodeBersih,
        lantai: lantaiAngka,
        harga_bulanan: hargaAngka,
        fasilitas: dipilih.length ? dipilih.join(', ') : null,
        status,
      }
      if (kamar) await ubahKamar(kamar.id, input)
      else await buatKamar(kampungId, input)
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
        Nomor kamar
        <input value={kode} onChange={(e) => setKode(e.target.value)} placeholder="Contoh: A1" required />
      </label>
      <label>
        Lantai (opsional)
        <input
          inputMode="numeric"
          value={lantai}
          onChange={(e) => setLantai(e.target.value)}
          placeholder="Contoh: 1"
        />
      </label>
      <label>
        Harga sewa per bulan (Rp)
        <input
          inputMode="numeric"
          value={harga}
          onChange={(e) => setHarga(e.target.value)}
          placeholder="Contoh: 1500000"
          required
        />
      </label>

      <fieldset className="kos-form__fasilitas">
        <legend>Fasilitas</legend>
        <div className="kos-chip-baris">
          {semuaPilihan.map((f) => (
            <button
              type="button"
              key={f}
              className={`kos-chip${dipilih.includes(f) ? ' is-aktif' : ''}`}
              aria-pressed={dipilih.includes(f)}
              onClick={() => toggle(f)}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="kos-form__baris">
          <input
            value={lain}
            onChange={(e) => setLain(e.target.value)}
            placeholder="Fasilitas lain"
            aria-label="Fasilitas lain"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                tambahLain()
              }
            }}
          />
          <button type="button" className="btn btn--sekunder" onClick={tambahLain}>
            Tambah
          </button>
        </div>
      </fieldset>

      <label>
        Status
        {terisi ? (
          <select value="terisi" disabled>
            <option value="terisi">Terisi</option>
          </select>
        ) : (
          <select value={status} onChange={(e) => setStatus(e.target.value as StatusKamar)}>
            <option value="kosong">Kosong</option>
            <option value="perawatan">Perawatan</option>
          </select>
        )}
      </label>
      {terisi && (
        <p className="kos-teks-kecil">
          Status "Terisi" diatur otomatis lewat check-in dan check-out.
        </p>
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
          {menyimpan ? 'Menyimpan…' : kamar ? 'Simpan perubahan' : 'Tambah kamar'}
        </button>
      </div>
    </form>
  )
}
