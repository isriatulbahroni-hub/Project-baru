import { useCallback, useEffect, useState } from 'react'
import { formatRupiah } from '../../lib/format'
import { namaBulan, tglDariWaktu } from '../../lib/tanggal'
import { useMuatData } from '../../lib/useMuatData'
import { antrianBukti, bersihkanFileBukti, setujuiBukti, tolakBukti, urlFileBukti } from './api'
import type { BuktiMasuk } from './tipe'
import { angkaDariTeks, pesanBukti } from './util'
import './bukti.css'

/**
 * Antrian bukti transfer untuk pemilik. Setelah disetujui atau ditolak, gambar otomatis dihapus dari Storage.
 * Tidak menampilkan apa-apa bila antrian kosong. Saat dibuka, file sisa yang gagal terhapus ikut dibersihkan.
 */
export default function AntrianBukti({ kampungId }: { kampungId: string }) {
  const ambil = useCallback(() => antrianBukti(kampungId), [kampungId])
  const { data, error, muatUlang } = useMuatData(ambil)

  useEffect(() => {
    void bersihkanFileBukti(kampungId)
  }, [kampungId])

  if (error) {
    return (
      <p className="alert alert--error" role="alert">
        {error}
      </p>
    )
  }
  if (!data || data.length === 0) return null

  return (
    <section className="bk-antrian" aria-label="Bukti transfer masuk">
      <h2 className="bk-judul">
        Bukti transfer masuk <span className="bk-lencana">{data.length}</span>
      </h2>
      {data.map((b) => (
        <ItemBukti key={b.id} bukti={b} onSelesai={muatUlang} />
      ))}
    </section>
  )
}

function ItemBukti({ bukti, onSelesai }: { bukti: BuktiMasuk; onSelesai: () => void }) {
  const ambilUrl = useCallback(() => urlFileBukti(bukti.filePath), [bukti.filePath])
  const { data: url, error: galatGambar } = useMuatData(ambilUrl)
  const [nominal, setNominal] = useState(String(bukti.jumlahKlaim ?? bukti.sisa))
  const [menolak, setMenolak] = useState(false)
  const [alasan, setAlasan] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)

  async function setujui() {
    const n = angkaDariTeks(nominal)
    if (!n) {
      setGalat('Isi nominal yang diterima.')
      return
    }
    setSibuk(true)
    setGalat(null)
    try {
      await setujuiBukti(bukti.id, n)
      onSelesai()
    } catch (err) {
      setGalat(pesanBukti(err, 'Gagal menyetujui bukti. Coba lagi.'))
      setSibuk(false)
    }
  }

  async function tolak() {
    setSibuk(true)
    setGalat(null)
    try {
      await tolakBukti(bukti.id, alasan)
      onSelesai()
    } catch (err) {
      setGalat(pesanBukti(err, 'Gagal menolak bukti. Coba lagi.'))
      setSibuk(false)
    }
  }

  return (
    <article className="bk-item">
      <header>
        <strong>{bukti.namaPenghuni}</strong>
        <small>
          {bukti.periode ? `Tagihan ${namaBulan(bukti.periode.slice(0, 7))}, ` : ''}sisa {formatRupiah(bukti.sisa)}
        </small>
        <small>Dikirim {tglDariWaktu(bukti.dibuat)}</small>
        {bukti.catatan ? <small>Catatan: {bukti.catatan}</small> : null}
      </header>

      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="bk-gambar">
          <img src={url} alt={`Bukti transfer ${bukti.namaPenghuni}`} loading="lazy" />
        </a>
      ) : (
        <p className="bk-catatan">{galatGambar ? 'Gambar tidak bisa dimuat.' : 'Memuat gambar...'}</p>
      )}

      <label className="bk-isian">
        <span>Nominal diterima (Rp)</span>
        <input inputMode="numeric" value={nominal} onChange={(e) => setNominal(e.target.value)} disabled={sibuk} />
      </label>

      {menolak ? (
        <>
          <label className="bk-isian">
            <span>Alasan penolakan (opsional)</span>
            <input value={alasan} maxLength={300} onChange={(e) => setAlasan(e.target.value)} disabled={sibuk} />
          </label>
          <div className="bk-aksi">
            <button type="button" className="btn bk-btn-bahaya" onClick={() => void tolak()} disabled={sibuk}>
              Tolak bukti
            </button>
            <button type="button" className="btn btn--link" onClick={() => setMenolak(false)} disabled={sibuk}>
              Batal
            </button>
          </div>
        </>
      ) : (
        <div className="bk-aksi">
          <button type="button" className="btn" onClick={() => void setujui()} disabled={sibuk}>
            {sibuk ? 'Memproses...' : 'Setujui'}
          </button>
          <button type="button" className="btn btn--link" onClick={() => setMenolak(true)} disabled={sibuk}>
            Tolak
          </button>
        </div>
      )}
      <p className="bk-catatan">Setelah disetujui atau ditolak, gambar otomatis dihapus dari server.</p>
      {galat ? (
        <p className="alert alert--error" role="alert">
          {galat}
        </p>
      ) : null}
    </article>
  )
}
