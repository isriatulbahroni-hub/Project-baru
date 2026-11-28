import { useCallback, useState } from 'react'
import { formatRupiah } from '../../lib/format'
import { ambilLaporan } from './api'
import { bulanIniWIB, geserBulan, namaBulan } from './tanggal'
import { useMuatData } from './useMuatData'

function labelDisiplin(persen: number): string {
  if (persen >= 90) return 'Sangat disiplin'
  if (persen >= 70) return 'Cukup disiplin'
  return 'Perlu perhatian'
}

export default function PanelLaporan({ kampungId }: { kampungId: string }) {
  const bulanIni = bulanIniWIB()
  const [bulan, setBulan] = useState(bulanIni)

  const ambil = useCallback(() => ambilLaporan(kampungId, bulan), [kampungId, bulan])
  const { data: l, loading, error } = useMuatData(ambil)

  const persenTerkumpul = l && l.totalDitagih > 0 ? Math.round((l.terkumpul / l.totalDitagih) * 100) : 0

  return (
    <div>
      <div className="tg-stepper">
        <button type="button" className="btn btn--link" aria-label="Bulan sebelumnya" onClick={() => setBulan(geserBulan(bulan, -1))}>
          ‹
        </button>
        <strong>{namaBulan(bulan)}</strong>
        <button
          type="button"
          className="btn btn--link"
          aria-label="Bulan berikutnya"
          disabled={bulan >= bulanIni}
          onClick={() => setBulan(geserBulan(bulan, 1))}
        >
          ›
        </button>
      </div>

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      {loading && <p className="tg-info">Menghitung laporan…</p>}

      {!loading && l && (
        <div className="tg-laporan">
          <section className="tg-kartu">
            <div className="tg-kecil">Pemasukan bulan ini</div>
            <div className="tg-angka">{formatRupiah(l.pemasukan)}</div>
            <div className="tg-kecil">
              {l.jumlahPembayaran} pembayaran · Tunai {formatRupiah(l.pemasukanTunai)} · Transfer bank{' '}
              {formatRupiah(l.pemasukanTransfer)} · QRIS {formatRupiah(l.pemasukanQris)}
              {l.pemasukanLain > 0 ? ` · Lainnya ${formatRupiah(l.pemasukanLain)}` : ''}
            </div>
          </section>

          <section className="tg-kartu">
            <div className="tg-kecil">Tagihan periode {namaBulan(bulan)}</div>
            <div className="tg-angka">{formatRupiah(l.totalDitagih)}</div>
            <div className="tg-bar" aria-hidden="true">
              <div className="tg-bar__isi" style={{ width: `${persenTerkumpul}%` }} />
            </div>
            <div className="tg-kecil">
              Terkumpul {formatRupiah(l.terkumpul)} ({persenTerkumpul}%) dari {l.jumlahTagihan} tagihan
            </div>
          </section>

          <section className="tg-kartu">
            <div className="tg-kecil">Tunggakan</div>
            <div className="tg-angka tg-angka--merah">{formatRupiah(l.tunggakanTotal)}</div>
            <div className="tg-kecil">
              Seluruh tagihan yang lewat jatuh tempo per hari ini. Dari periode {namaBulan(bulan)}:{' '}
              {formatRupiah(l.tunggakanPeriode)}
            </div>
          </section>

          <section className="tg-kartu">
            <div className="tg-kecil">Tingkat disiplin bayar</div>
            {l.disiplinPersen === null ? (
              <div className="tg-kecil">Belum ada tagihan yang lunas atau jatuh tempo pada periode ini.</div>
            ) : (
              <>
                <div className="tg-angka">{l.disiplinPersen}%</div>
                <div className="tg-bar" aria-hidden="true">
                  <div className="tg-bar__isi" style={{ width: `${l.disiplinPersen}%` }} />
                </div>
                <div className="tg-kecil">
                  {labelDisiplin(l.disiplinPersen)} · {l.tepatWaktu} dari {l.dinilai} tagihan lunas tepat waktu
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
