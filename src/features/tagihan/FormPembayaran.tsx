import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { pesanError } from '../../lib/errors'
import { formatRupiah } from '../../lib/format'
import { MAKS_UKURAN_BUKTI, catatPembayaran, riwayatPembayaran, urlBukti } from './api'
import { namaBulan, tanggalWIB, tglDariWaktu } from './tanggal'
import type { MetodeManual, TagihanItem } from './types'
import { useMuatData } from './useMuatData'

interface Props {
  tagihan: TagihanItem
  kampungId: string
  onTutup: () => void
  onTersimpan: () => void
}

const METODE: { nilai: MetodeManual; label: string }[] = [
  { nilai: 'tunai', label: 'Tunai' },
  { nilai: 'transfer', label: 'Transfer bank' },
  { nilai: 'qris', label: 'QRIS' },
]

const LABEL_METODE: Record<string, string> = {
  tunai: 'Tunai',
  transfer: 'Transfer bank',
  qris: 'QRIS',
  lainnya: 'Lainnya',
}

export default function FormPembayaran({ tagihan, kampungId, onTutup, onTersimpan }: Props) {
  const hariIni = tanggalWIB()
  const bisaBayar = tagihan.sisa > 0 && tagihan.status !== 'lunas'

  const [metode, setMetode] = useState<MetodeManual>('tunai')
  const [nominal, setNominal] = useState(String(tagihan.sisa))
  const [tanggal, setTanggal] = useState(hariIni)
  const [catatan, setCatatan] = useState('')
  const [bukti, setBukti] = useState<File | null>(null)
  const [pesan, setPesan] = useState<string | null>(null)
  const [menyimpan, setMenyimpan] = useState(false)

  const ambilRiwayat = useCallback(() => riwayatPembayaran(tagihan.id), [tagihan.id])
  const riwayat = useMuatData(ambilRiwayat)

  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !menyimpan) onTutup()
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  }, [onTutup, menyimpan])

  const angka = Number(nominal.replace(/\D/g, ''))

  function validasi(): string | null {
    if (!Number.isInteger(angka) || angka <= 0) return 'Nominal harus lebih dari 0.'
    if (angka > tagihan.sisa) return `Nominal melebihi sisa tagihan (${formatRupiah(tagihan.sisa)}).`
    if (!tanggal) return 'Tanggal bayar wajib diisi.'
    if (tanggal > hariIni) return 'Tanggal bayar tidak boleh di masa depan.'
    if (bukti && !bukti.type.startsWith('image/')) return 'Bukti harus berupa foto.'
    if (bukti && bukti.size > MAKS_UKURAN_BUKTI) return 'Ukuran foto bukti maksimal 5 MB.'
    return null
  }

  async function simpan(e: FormEvent) {
    e.preventDefault()
    const salah = validasi()
    if (salah) {
      setPesan(salah)
      return
    }
    setPesan(null)
    setMenyimpan(true)
    try {
      await catatPembayaran({
        kampungId,
        tagihanId: tagihan.id,
        jumlah: angka,
        metode,
        tanggal,
        catatan,
        bukti,
      })
      onTersimpan()
    } catch (err) {
      setPesan(pesanError(err, 'Pembayaran gagal disimpan. Coba lagi.'))
    } finally {
      setMenyimpan(false)
    }
  }

  async function lihatBukti(path: string) {
    // Jendela dibuka dulu (masih dalam gestur sentuhan) agar tidak diblokir peramban HP.
    const jendela = window.open('about:blank', '_blank')
    try {
      const url = await urlBukti(path)
      if (jendela) jendela.location.href = url
      else window.location.assign(url)
    } catch (err) {
      jendela?.close()
      setPesan(pesanError(err, 'Foto bukti tidak bisa dibuka.'))
    }
  }

  return (
    <div className="tg-latar" onClick={() => !menyimpan && onTutup()}>
      <div
        className="tg-lembar"
        role="dialog"
        aria-modal="true"
        aria-label="Pembayaran tagihan"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="tg-lembar__kepala">
          <div>
            <strong>{tagihan.namaPenghuni}</strong>
            <div className="tg-kecil">
              {namaBulan(tagihan.periode.slice(0, 7))} · Sisa {formatRupiah(tagihan.sisa)}
            </div>
          </div>
          <button type="button" className="btn btn--link" onClick={onTutup} disabled={menyimpan}>
            Tutup
          </button>
        </div>

        {bisaBayar && (
          <form className="tg-form" onSubmit={simpan}>
            <fieldset className="tg-metode">
              <legend>Metode</legend>
              {METODE.map((m) => (
                <label key={m.nilai} className={metode === m.nilai ? 'tg-opsi is-aktif' : 'tg-opsi'}>
                  <input
                    type="radio"
                    name="metode"
                    value={m.nilai}
                    checked={metode === m.nilai}
                    onChange={() => setMetode(m.nilai)}
                  />
                  {m.label}
                </label>
              ))}
            </fieldset>

            <label>
              <span>Nominal (Rp)</span>
              <input
                inputMode="numeric"
                value={nominal}
                onChange={(e) => setNominal(e.target.value.replace(/\D/g, ''))}
                required
              />
              <small className="tg-kecil">{angka > 0 ? formatRupiah(angka) : ' '}</small>
            </label>

            <label>
              <span>Tanggal bayar</span>
              <input type="date" value={tanggal} max={hariIni} onChange={(e) => setTanggal(e.target.value)} required />
            </label>

            <label>
              <span>Bukti foto (opsional)</span>
              <input type="file" accept="image/*" onChange={(e) => setBukti(e.target.files?.[0] ?? null)} />
            </label>

            <label>
              <span>Catatan (opsional)</span>
              <input value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={200} />
            </label>

            {pesan && (
              <p className="alert alert--error" role="alert">
                {pesan}
              </p>
            )}

            <button type="submit" className="btn" disabled={menyimpan}>
              {menyimpan ? 'Menyimpan…' : 'Simpan pembayaran'}
            </button>
          </form>
        )}

        {!bisaBayar && pesan && (
          <p className="alert alert--error" role="alert">
            {pesan}
          </p>
        )}

        <h2 className="tg-sub">Riwayat pembayaran</h2>
        {riwayat.loading && <p className="tg-info">Memuat…</p>}
        {riwayat.error && (
          <p className="alert alert--error" role="alert">
            {riwayat.error}
          </p>
        )}
        {!riwayat.loading && !riwayat.error && (riwayat.data ?? []).length === 0 && (
          <p className="tg-info">Belum ada pembayaran.</p>
        )}
        <ul className="tg-riwayat">
          {(riwayat.data ?? []).map((p) => (
            <li key={p.id}>
              <div>
                <strong>{formatRupiah(p.jumlah)}</strong>
                <div className="tg-kecil">
                  {tglDariWaktu(p.dibayar_pada)} · {LABEL_METODE[p.metode] ?? p.metode}
                  {p.catatan ? ` · ${p.catatan}` : ''}
                </div>
              </div>
              {p.bukti_url && (
                <button type="button" className="btn btn--link" onClick={() => lihatBukti(p.bukti_url as string)}>
                  Lihat bukti
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
