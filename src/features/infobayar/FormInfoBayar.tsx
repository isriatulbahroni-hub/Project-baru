import { useCallback, useState, type FormEvent } from 'react'
import { pesanError } from '../../lib/errors'
import { useMuatData } from '../../lib/useMuatData'
import { normalisasiNoHp } from '../../lib/whatsapp'
import {
  EKSTENSI_QRIS,
  MAKS_UKURAN_QRIS,
  ambilInfoBayar,
  hapusBerkasQris,
  simpanInfoBayar,
  unggahQris,
  urlQris,
} from './api'
import { INFO_KOSONG, type InfoBayar } from './tipe'
import './infobayar.css'

interface PropsIsi {
  kampungId: string
  awal: InfoBayar
}

type Pesan = { jenis: 'ok' | 'error'; teks: string }

function FormIsi({ kampungId, awal }: PropsIsi) {
  const [isi, setIsi] = useState<InfoBayar>(awal)
  const [berkas, setBerkas] = useState<File | null>(null)
  const [kunciBerkas, setKunciBerkas] = useState(0)
  const [hapusQris, setHapusQris] = useState(false)
  const [pesan, setPesan] = useState<Pesan | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)

  const ambilGambar = useCallback(async () => (isi.qrisPath ? urlQris(isi.qrisPath) : null), [isi.qrisPath])
  const gambar = useMuatData(ambilGambar)

  function ubah<K extends keyof InfoBayar>(kunci: K, nilai: InfoBayar[K]) {
    setIsi((sebelumnya) => ({ ...sebelumnya, [kunci]: nilai }))
  }

  function validasi(): string | null {
    const adaRekening = isi.bankRekening.trim() !== ''
    if (adaRekening) {
      if (isi.bankRekening.replace(/\D/g, '').length < 5) return 'Nomor rekening terlalu pendek.'
      if (!isi.bankNama.trim()) return 'Nama bank wajib diisi bila nomor rekening diisi.'
      if (!isi.bankAtasNama.trim()) return 'Atas nama rekening wajib diisi.'
    }
    if (isi.kontakWa.trim() !== '' && !normalisasiNoHp(isi.kontakWa)) {
      return 'Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.'
    }
    if (berkas) {
      if (!(berkas.type in EKSTENSI_QRIS)) return 'Gambar QRIS harus berformat JPG, PNG, atau WebP.'
      if (berkas.size > MAKS_UKURAN_QRIS) return 'Ukuran gambar QRIS maksimal 5 MB.'
    }
    return null
  }

  async function simpan(e: FormEvent) {
    e.preventDefault()
    const salah = validasi()
    if (salah) {
      setPesan({ jenis: 'error', teks: salah })
      return
    }
    setPesan(null)
    setMenyimpan(true)

    const lama = isi.qrisPath
    let pathBaru: string | null = null
    try {
      if (berkas) pathBaru = await unggahQris(kampungId, berkas)
      const qrisPath = pathBaru ?? (hapusQris ? null : lama)
      await simpanInfoBayar(kampungId, { ...isi, qrisPath })
      if ((pathBaru || hapusQris) && lama) await hapusBerkasQris(lama)

      setIsi((sebelumnya) => ({ ...sebelumnya, qrisPath }))
      setBerkas(null)
      setHapusQris(false)
      setKunciBerkas((k) => k + 1)
      setPesan({ jenis: 'ok', teks: 'Info pembayaran tersimpan.' })
    } catch (err) {
      if (pathBaru) await hapusBerkasQris(pathBaru)
      setPesan({ jenis: 'error', teks: pesanError(err, 'Info pembayaran gagal disimpan. Coba lagi.') })
    } finally {
      setMenyimpan(false)
    }
  }

  const adaQrisTersimpan = isi.qrisPath !== null && !hapusQris

  return (
    <form className="ib-form" onSubmit={simpan}>
      <p className="ib-info">
        Isi cara bayar yang kamu terima. Penghuni akan melihatnya di Beranda dan halaman Tagihan. Pembayaran tunai tidak
        perlu diisi.
      </p>

      <fieldset className="ib-grup">
        <legend>Transfer bank</legend>
        <label>
          <span>Nama bank</span>
          <input value={isi.bankNama} onChange={(e) => ubah('bankNama', e.target.value)} placeholder="BCA, BRI, Mandiri..." maxLength={40} />
        </label>
        <label>
          <span>Nomor rekening</span>
          <input
            inputMode="numeric"
            value={isi.bankRekening}
            onChange={(e) => ubah('bankRekening', e.target.value)}
            maxLength={40}
          />
        </label>
        <label>
          <span>Atas nama</span>
          <input value={isi.bankAtasNama} onChange={(e) => ubah('bankAtasNama', e.target.value)} maxLength={80} />
        </label>
      </fieldset>

      <fieldset className="ib-grup">
        <legend>QRIS</legend>
        {adaQrisTersimpan ? (
          <div className="ib-qris">
            {gambar.loading ? <p className="ib-info">Memuat gambar...</p> : null}
            {gambar.data ? <img src={gambar.data} alt="QRIS saat ini" className="ib-qris__gambar" /> : null}
            {gambar.error ? <p className="alert alert--error">{gambar.error}</p> : null}
            <button type="button" className="btn btn--link" onClick={() => setHapusQris(true)} disabled={menyimpan}>
              Hapus gambar QRIS
            </button>
          </div>
        ) : (
          <p className="ib-info">{hapusQris ? 'Gambar QRIS akan dihapus saat disimpan.' : 'Belum ada gambar QRIS.'}</p>
        )}
        <label>
          <span>{adaQrisTersimpan ? 'Ganti gambar QRIS' : 'Unggah gambar QRIS'} (JPG, PNG, WebP)</span>
          <input
            key={kunciBerkas}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              setBerkas(e.target.files?.[0] ?? null)
              if (e.target.files?.[0]) setHapusQris(false)
            }}
          />
        </label>
      </fieldset>

      <fieldset className="ib-grup">
        <legend>Konfirmasi dan catatan</legend>
        <label>
          <span>Nomor WhatsApp untuk konfirmasi (opsional)</span>
          <input
            inputMode="tel"
            value={isi.kontakWa}
            onChange={(e) => ubah('kontakWa', e.target.value)}
            placeholder="0812 3456 7890"
            maxLength={20}
          />
        </label>
        <label>
          <span>Catatan untuk penghuni (opsional)</span>
          <input
            value={isi.catatan}
            onChange={(e) => ubah('catatan', e.target.value)}
            placeholder="Contoh: kirim bukti transfer setelah membayar"
            maxLength={200}
          />
        </label>
      </fieldset>

      {pesan ? (
        <p className={pesan.jenis === 'ok' ? 'alert alert--info' : 'alert alert--error'} role={pesan.jenis === 'ok' ? 'status' : 'alert'}>
          {pesan.teks}
        </p>
      ) : null}

      <button type="submit" className="btn" disabled={menyimpan}>
        {menyimpan ? 'Menyimpan...' : 'Simpan info pembayaran'}
      </button>
    </form>
  )
}

/** Editor info pembayaran untuk pemilik kos. */
export default function FormInfoBayar({ kampungId }: { kampungId: string }) {
  const ambil = useCallback(() => ambilInfoBayar(kampungId), [kampungId])
  const { data, loading, error } = useMuatData(ambil)

  if (loading) return <p className="ib-info">Memuat...</p>
  if (error) {
    return (
      <div>
        <p className="alert alert--error" role="alert">
          {error}
        </p>
        <p className="ib-info">
          Pastikan migrasi 20261129100000_info_pembayaran.sql sudah dijalankan di Supabase.
        </p>
      </div>
    )
  }
  return <FormIsi key={kampungId} kampungId={kampungId} awal={data ?? INFO_KOSONG} />
}
