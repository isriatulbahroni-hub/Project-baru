import { useCallback, useState, type FormEvent } from 'react'
import { pesanError } from '../../lib/errors'
import { formatRupiah } from '../../lib/format'
import { tanggalWIB } from '../../lib/tanggal'
import { useMuatData } from '../../lib/useMuatData'
import { KesalahanInput, bayarHutang, catatPengeluaran, daftarHutang, daftarPengeluaran, daftarVendor, tambahVendor, urlNota } from './api'
import { KATEGORI_PENGELUARAN, LABEL_KATEGORI, type KategoriPengeluaran } from './types'

function angka(teks: string): number {
  const n = Number(teks.replace(/\D/g, ''))
  return Number.isSafeInteger(n) ? n : 0
}

export default function PanelPengeluaran({ kampungId }: { kampungId: string }) {
  const hariIni = tanggalWIB()
  const bulan = hariIni.slice(0, 7)
  const ambilDaftar = useCallback(() => daftarPengeluaran(kampungId, `${bulan}-01`, hariIni), [kampungId, bulan, hariIni])
  const ambilHutang = useCallback(() => daftarHutang(kampungId), [kampungId])
  const ambilVendor = useCallback(() => daftarVendor(kampungId), [kampungId])
  const daftar = useMuatData(ambilDaftar)
  const hutang = useMuatData(ambilHutang)
  const vendor = useMuatData(ambilVendor)

  const [kategori, setKategori] = useState<KategoriPengeluaran>('lainnya')
  const [tanggal, setTanggal] = useState(hariIni)
  const [jumlah, setJumlah] = useState('')
  const [dibayar, setDibayar] = useState('')
  const [vendorId, setVendorId] = useState('')
  const [jatuhTempo, setJatuhTempo] = useState('')
  const [keterangan, setKeterangan] = useState('')
  const [nota, setNota] = useState<File | null>(null)
  const [vendorBaru, setVendorBaru] = useState('')
  const [simpan, setSimpan] = useState(false)
  const [pesan, setPesan] = useState<{ jenis: 'error' | 'info'; teks: string } | null>(null)

  const nilai = angka(jumlah)
  const nilaiBayar = dibayar === '' ? nilai : angka(dibayar)

  async function kirim(e: FormEvent) {
    e.preventDefault()
    setPesan(null)
    setSimpan(true)
    try {
      await catatPengeluaran({
        kampungId,
        kategori,
        tanggal,
        jumlah: nilai,
        keterangan,
        vendorId: vendorId || null,
        jatuhTempo: jatuhTempo || null,
        dibayarSekarang: nilaiBayar,
        nota,
      })
      setJumlah('')
      setDibayar('')
      setKeterangan('')
      setNota(null)
      setJatuhTempo('')
      setPesan({ jenis: 'info', teks: 'Pengeluaran tersimpan.' })
      daftar.muatUlang()
      hutang.muatUlang()
    } catch (err) {
      setPesan({ jenis: 'error', teks: err instanceof KesalahanInput ? err.message : pesanError(err) })
    } finally {
      setSimpan(false)
    }
  }

  async function tambah() {
    setPesan(null)
    try {
      await tambahVendor(kampungId, vendorBaru)
      setVendorBaru('')
      vendor.muatUlang()
    } catch (err) {
      setPesan({ jenis: 'error', teks: err instanceof KesalahanInput ? err.message : pesanError(err) })
    }
  }

  async function lunasi(id: string, sisa: number) {
    setPesan(null)
    try {
      await bayarHutang(kampungId, id, sisa, tanggalWIB())
      daftar.muatUlang()
      hutang.muatUlang()
    } catch (err) {
      setPesan({ jenis: 'error', teks: pesanError(err) })
    }
  }

  async function lihatNota(path: string) {
    try {
      window.open(await urlNota(path), '_blank', 'noopener')
    } catch (err) {
      setPesan({ jenis: 'error', teks: pesanError(err) })
    }
  }

  return (
    <div className="tg">
      {pesan && (
        <p className={pesan.jenis === 'error' ? 'alert alert--error' : 'alert alert--info'} role={pesan.jenis === 'error' ? 'alert' : 'status'}>
          {pesan.teks}
        </p>
      )}

      <form className="tg-form kj-form" onSubmit={kirim}>
        <h2>Catat pengeluaran</h2>
        <label>
          Kategori
          <select value={kategori} onChange={(e) => setKategori(e.target.value as KategoriPengeluaran)}>
            {KATEGORI_PENGELUARAN.map((k) => (
              <option key={k} value={k}>{LABEL_KATEGORI[k]}</option>
            ))}
          </select>
        </label>
        <label>
          Tanggal nota
          <input type="date" value={tanggal} max={hariIni} onChange={(e) => setTanggal(e.target.value)} required />
        </label>
        <label>
          Jumlah (Rp)
          <input inputMode="numeric" value={jumlah} onChange={(e) => setJumlah(e.target.value)} placeholder="300000" required />
        </label>
        <label>
          Dibayar sekarang (Rp, kosong = lunas)
          <input inputMode="numeric" value={dibayar} onChange={(e) => setDibayar(e.target.value)} placeholder={String(nilai || '')} />
        </label>
        <label>
          Vendor
          <select value={vendorId} onChange={(e) => setVendorId(e.target.value)}>
            <option value="">Tanpa vendor</option>
            {(vendor.data ?? []).map((v) => (
              <option key={v.id} value={v.id}>{v.nama}</option>
            ))}
          </select>
        </label>
        <div className="tg-baris">
          <input aria-label="Nama vendor baru" value={vendorBaru} onChange={(e) => setVendorBaru(e.target.value)} placeholder="Vendor baru" />
          <button type="button" className="btn btn--sekunder" onClick={tambah} disabled={!vendorBaru.trim()}>Tambah</button>
        </div>
        {nilaiBayar < nilai && (
          <label>
            Jatuh tempo hutang
            <input type="date" value={jatuhTempo} onChange={(e) => setJatuhTempo(e.target.value)} />
          </label>
        )}
        <label>
          Keterangan
          <input value={keterangan} onChange={(e) => setKeterangan(e.target.value)} />
        </label>
        <label>
          Foto/PDF nota
          <input type="file" accept="image/*,application/pdf" onChange={(e) => setNota(e.target.files?.[0] ?? null)} />
        </label>
        <button className="btn tg-penuh" disabled={simpan || nilai <= 0}>
          {simpan ? 'Menyimpan…' : 'Simpan pengeluaran'}
        </button>
      </form>

      <h2>Hutang vendor</h2>
      {hutang.loading ? <p className="tg-info">Memuat…</p> : hutang.error ? (
        <p className="alert alert--error" role="alert">{hutang.error}</p>
      ) : (hutang.data ?? []).length === 0 ? (
        <p className="tg-info">Tidak ada hutang.</p>
      ) : (
        <ul className="tg-daftar">
          {(hutang.data ?? []).map((h) => (
            <li key={h.id} className="tg-kartu">
              <div className="tg-kartu__atas">
                <strong>{LABEL_KATEGORI[h.kategori]}</strong>
                <span className={h.telat ? 'tg-lencana tg-lencana--telat' : 'tg-lencana'}>{h.telat ? 'Telat' : 'Belum lunas'}</span>
              </div>
              <p className="tg-kecil">Sisa {formatRupiah(h.sisa_hutang)} dari {formatRupiah(h.jumlah)}{h.jatuh_tempo ? ` · jatuh tempo ${h.jatuh_tempo}` : ''}</p>
              <div className="tg-aksi">
                <button type="button" className="btn btn--sekunder" onClick={() => lunasi(h.id, h.sisa_hutang)}>Lunasi sisa</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2>Pengeluaran bulan ini</h2>
      {daftar.loading ? <p className="tg-info">Memuat…</p> : daftar.error ? (
        <p className="alert alert--error" role="alert">{daftar.error}</p>
      ) : (daftar.data ?? []).length === 0 ? (
        <p className="tg-info">Belum ada pengeluaran bulan ini.</p>
      ) : (
        <ul className="tg-daftar">
          {(daftar.data ?? []).map((p) => (
            <li key={p.id} className="tg-kartu">
              <div className="tg-kartu__atas">
                <strong>{LABEL_KATEGORI[p.kategori]}</strong>
                <strong>{formatRupiah(p.jumlah)}</strong>
              </div>
              <p className="tg-kecil">{p.tanggal}{p.keterangan ? ` · ${p.keterangan}` : ''}</p>
              {p.bukti_url && (
                <button type="button" className="btn btn--link" onClick={() => lihatNota(p.bukti_url as string)}>Lihat nota</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
