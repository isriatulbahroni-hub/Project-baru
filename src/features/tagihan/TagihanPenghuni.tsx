import { useCallback, useState } from 'react'
import { formatRupiah } from '../../lib/format'
import { useMuatData } from '../../lib/useMuatData'
import FormPembayaran from './FormPembayaran'
import { tagihanPenghuni } from './penghuni'
import { namaBulan, tglPendek } from './tanggal'
import type { TagihanItem } from './types'
import './tagihan.css'
import './tagihan-penghuni.css'

interface Props {
  kampungId: string
  tenantId: string
  namaPenghuni: string
  kodeKamar: string | null
}

const LABEL_STATUS: Record<TagihanItem['status'], string> = {
  belum_bayar: 'Belum bayar',
  sebagian: 'Sebagian',
  lunas: 'Lunas',
  dibatalkan: 'Dibatalkan',
}

function kelasStatus(t: TagihanItem): string {
  if (t.status === 'lunas') return 'tp-status tp-status--lunas'
  if (t.telat) return 'tp-status tp-status--telat'
  return 'tp-status'
}

function labelStatus(t: TagihanItem): string {
  return t.telat && t.status !== 'lunas' ? 'Telat' : LABEL_STATUS[t.status]
}

/** Tagihan dan pembayaran satu penghuni, dengan tombol catat pembayaran. Dipakai di detail penghuni (halaman Kos). */
export default function TagihanPenghuni({ kampungId, tenantId, namaPenghuni, kodeKamar }: Props) {
  const [dibuka, setDibuka] = useState<TagihanItem | null>(null)

  const ambil = useCallback(
    () => tagihanPenghuni(kampungId, tenantId, namaPenghuni, kodeKamar),
    [kampungId, tenantId, namaPenghuni, kodeKamar],
  )
  const { data, loading, error, muatUlang } = useMuatData(ambil)

  const daftar = data ?? []
  const totalSisa = daftar.filter((t) => t.status !== 'lunas').reduce((jumlah, t) => jumlah + t.sisa, 0)

  return (
    <section className="tp">
      <h4 className="tp-judul">Tagihan dan pembayaran</h4>

      {loading ? <p className="tp-info">Memuat...</p> : null}
      {error ? (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && !error && daftar.length === 0 ? (
        <p className="tp-info">
          Belum ada tagihan untuk penghuni ini. Buat tagihan bulan ini di halaman Tagihan (tombol buat tagihan), setelah
          penghuni punya kontrak aktif.
        </p>
      ) : null}

      {!loading && !error && daftar.length > 0 ? (
        <>
          <p className="tp-ringkas">
            {totalSisa > 0 ? (
              <>
                Sisa yang harus dibayar: <strong>{formatRupiah(totalSisa)}</strong>
              </>
            ) : (
              'Semua tagihan lunas.'
            )}
          </p>
          <ul className="tp-daftar">
            {daftar.map((t) => (
              <li key={t.id}>
                <div className="tp-baris">
                  <span>
                    <strong>{namaBulan(t.periode.slice(0, 7))}</strong>
                    <small className="tp-info">Jatuh tempo {tglPendek(t.jatuhTempo)}</small>
                  </span>
                  <span className={kelasStatus(t)}>{labelStatus(t)}</span>
                </div>
                <div className="tp-baris">
                  <small className="tp-info">
                    {formatRupiah(t.jumlah)}
                    {t.dibayar > 0 && t.status !== 'lunas' ? `, dibayar ${formatRupiah(t.dibayar)}` : ''}
                  </small>
                  <button type="button" className="btn btn--link" onClick={() => setDibuka(t)}>
                    {t.status === 'lunas' ? 'Lihat riwayat' : 'Catat pembayaran'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {dibuka ? (
        <FormPembayaran
          tagihan={dibuka}
          kampungId={kampungId}
          onTutup={() => setDibuka(null)}
          onTersimpan={() => {
            setDibuka(null)
            muatUlang()
          }}
        />
      ) : null}
    </section>
  )
}
