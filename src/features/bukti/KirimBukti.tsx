import { useCallback, useState, type ChangeEvent } from 'react'
import { formatRupiah } from '../../lib/format'
import { tglDariWaktu } from '../../lib/tanggal'
import { useMuatData } from '../../lib/useMuatData'
import { batalkanBukti, buktiSaya, kirimBukti } from './api'
import type { BuktiSaya, StatusBukti } from './tipe'
import { angkaDariTeks, pesanBukti } from './util'
import './bukti.css'

const LABEL: Record<StatusBukti, string> = {
  menunggu: 'Menunggu ditinjau',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
}

/** Kirim foto bukti transfer untuk satu tagihan. Gambar dikecilkan otomatis dan dihapus setelah pemilik meninjau. */
export default function KirimBukti({ invoiceId }: { invoiceId: string }) {
  const ambil = useCallback(() => buktiSaya(invoiceId), [invoiceId])
  const { data, muatUlang } = useMuatData(ambil)
  const [berkas, setBerkas] = useState<File | null>(null)
  const [jumlah, setJumlah] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [kunciInput, setKunciInput] = useState(0)

  function pilih(e: ChangeEvent<HTMLInputElement>) {
    setBerkas(e.target.files?.[0] ?? null)
    setGalat(null)
    setInfo(null)
  }

  async function kirim() {
    if (!berkas) {
      setGalat('Pilih foto bukti transfer dulu.')
      return
    }
    setSibuk(true)
    setGalat(null)
    setInfo(null)
    try {
      await kirimBukti({ invoiceId, berkas, jumlah: angkaDariTeks(jumlah) })
      setBerkas(null)
      setJumlah('')
      setKunciInput((k) => k + 1)
      setInfo('Bukti terkirim. Pemilik kos akan memeriksanya.')
      muatUlang()
    } catch (err) {
      setGalat(pesanBukti(err, 'Gagal mengirim bukti. Coba lagi.'))
    } finally {
      setSibuk(false)
    }
  }

  async function batalkan(b: BuktiSaya) {
    setSibuk(true)
    setGalat(null)
    try {
      await batalkanBukti(b.id, b.filePath)
      muatUlang()
    } catch (err) {
      setGalat(pesanBukti(err, 'Gagal membatalkan bukti. Coba lagi.'))
    } finally {
      setSibuk(false)
    }
  }

  return (
    <section className="bk-kartu" aria-label="Kirim bukti transfer">
      <h2 className="bk-judul">Sudah transfer? Kirim buktinya</h2>
      <label className="bk-isian">
        <span>Foto bukti transfer</span>
        <input key={kunciInput} type="file" accept="image/jpeg,image/png,image/webp,image/*" onChange={pilih} disabled={sibuk} />
      </label>
      <label className="bk-isian">
        <span>Nominal yang ditransfer (opsional)</span>
        <input
          inputMode="numeric"
          placeholder="mis. 750000"
          value={jumlah}
          onChange={(e) => setJumlah(e.target.value)}
          disabled={sibuk}
        />
      </label>
      <button type="button" className="btn" onClick={() => void kirim()} disabled={sibuk || !berkas}>
        {sibuk ? 'Mengirim...' : 'Kirim bukti'}
      </button>
      <p className="bk-catatan">Gambar dikecilkan otomatis dan dihapus dari server setelah pemilik meninjaunya.</p>
      {galat ? (
        <p className="alert alert--error" role="alert">
          {galat}
        </p>
      ) : null}
      {info ? <p className="alert alert--info">{info}</p> : null}

      {data && data.length > 0 ? (
        <ul className="bk-daftar">
          {data.slice(0, 3).map((b) => (
            <li key={b.id}>
              <span>
                <strong className={`bk-status bk-status--${b.status}`}>{LABEL[b.status]}</strong>
                <small>
                  {tglDariWaktu(b.dibuat)}
                  {b.jumlahKlaim ? `, ${formatRupiah(b.jumlahKlaim)}` : ''}
                </small>
                {b.status === 'ditolak' && b.alasanTolak ? <small>Alasan: {b.alasanTolak}</small> : null}
              </span>
              {b.status === 'menunggu' ? (
                <button type="button" className="btn btn--link" onClick={() => void batalkan(b)} disabled={sibuk}>
                  Batalkan
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
