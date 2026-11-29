import { useCallback, useState } from 'react'
import { formatRupiah } from '../../lib/format'
import { geserBulan, tanggalWIB } from '../../lib/tanggal'
import { useMuatData } from '../../lib/useMuatData'
import { ambilDataKeuangan } from './api'
import { bukuKas, hariDalamBulan, hitungArusKas, hitungLabaRugi, keCsv } from './hitung'
import { LABEL_KATEGORI, type KategoriPengeluaran } from './types'

type Rentang = 'bulan' | 'tahun'

function namaBulanPanjang(bulan: string): string {
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${bulan}-01T00:00:00Z`))
}

function unduhCsv(nama: string, isi: string): void {
  const url = URL.createObjectURL(new Blob([isi], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nama
  a.click()
  URL.revokeObjectURL(url)
}

export default function PanelLabaRugi({ kampungId }: { kampungId: string }) {
  const bulanIni = tanggalWIB().slice(0, 7)
  const [rentang, setRentang] = useState<Rentang>('bulan')
  const [bulan, setBulan] = useState(bulanIni)
  const tahun = bulan.slice(0, 4)

  const dari = rentang === 'bulan' ? `${bulan}-01` : `${tahun}-01-01`
  const sampai = rentang === 'bulan' ? `${bulan}-${String(hariDalamBulan(bulan)).padStart(2, '0')}` : `${tahun}-12-31`

  const ambil = useCallback(() => ambilDataKeuangan(kampungId, dari, sampai), [kampungId, dari, sampai])
  const { data, loading, error } = useMuatData(ambil)

  const lr = data ? hitungLabaRugi(data, dari, sampai) : null
  const kas = data ? hitungArusKas(data, dari, sampai) : null

  function ekspor() {
    if (!data || !lr) return
    const baris = bukuKas(data.kas)
    unduhCsv(
      `buku-kas-${rentang === 'bulan' ? bulan : tahun}.csv`,
      keCsv(['Tanggal', 'Keterangan', 'Masuk', 'Keluar', 'Saldo'], baris.map((b) => [b.tanggal, b.keterangan, b.masuk, b.keluar, b.saldo])),
    )
  }

  return (
    <div className="tg">
      <div className="tg-chips" role="group" aria-label="Rentang laporan">
        <button type="button" className={rentang === 'bulan' ? 'tg-chip is-aktif' : 'tg-chip'} onClick={() => setRentang('bulan')}>Bulanan</button>
        <button type="button" className={rentang === 'tahun' ? 'tg-chip is-aktif' : 'tg-chip'} onClick={() => setRentang('tahun')}>Tahunan</button>
      </div>
      <div className="tg-stepper">
        <button type="button" className="btn btn--link" aria-label="Sebelumnya" onClick={() => setBulan(geserBulan(bulan, rentang === 'bulan' ? -1 : -12))}>‹</button>
        <strong>{rentang === 'bulan' ? namaBulanPanjang(bulan) : tahun}</strong>
        <button
          type="button"
          className="btn btn--link"
          aria-label="Berikutnya"
          disabled={geserBulan(bulan, rentang === 'bulan' ? 1 : 12) > bulanIni && (rentang === 'bulan' || Number(tahun) >= Number(bulanIni.slice(0, 4)))}
          onClick={() => setBulan(geserBulan(bulan, rentang === 'bulan' ? 1 : 12))}
        >›</button>
      </div>

      {error && <p className="alert alert--error" role="alert">{error}</p>}
      {loading && <p className="tg-info">Memuat…</p>}

      {lr && kas && !loading && (
        <>
          <section className="tg-kartu">
            <h2>Laba rugi</h2>
            <dl className="kj-ringkas">
              <dt>Pembayaran sewa</dt><dd>{formatRupiah(lr.pendapatanSewa)}</dd>
              <dt>Pemasukan lain</dt><dd>{formatRupiah(lr.pemasukanLain)}</dd>
              <dt>Pengembalian uang</dt><dd>− {formatRupiah(lr.refund)}</dd>
              <dt><strong>Total pendapatan</strong></dt><dd><strong>{formatRupiah(lr.totalPendapatan)}</strong></dd>
              {Object.entries(lr.bebanPerKategori).map(([k, v]) => (
                <div key={k} className="kj-baris">
                  <dt>Beban {LABEL_KATEGORI[k as KategoriPengeluaran] ?? k}</dt><dd>{formatRupiah(v)}</dd>
                </div>
              ))}
              <dt>Total beban</dt><dd>{formatRupiah(lr.totalBeban)}</dd>
              <dt><strong>{lr.laba >= 0 ? 'Laba' : 'Rugi'}</strong></dt><dd><strong>{formatRupiah(Math.abs(lr.laba))}</strong></dd>
            </dl>
          </section>
          <section className="tg-kartu">
            <h2>Arus kas</h2>
            <dl className="kj-ringkas">
              <dt>Kas masuk</dt><dd>{formatRupiah(kas.masuk)}</dd>
              <dt>Kas keluar</dt><dd>{formatRupiah(kas.keluar)}</dd>
              <dt><strong>Bersih</strong></dt><dd><strong>{kas.bersih < 0 ? '− ' : ''}{formatRupiah(Math.abs(kas.bersih))}</strong></dd>
            </dl>
            <p className="tg-kecil">Hutang vendor baru dihitung sebagai kas keluar saat dibayar.</p>
          </section>
          <button type="button" className="btn btn--sekunder tg-penuh" onClick={ekspor}>Unduh buku kas (CSV)</button>
        </>
      )}
    </div>
  )
}
