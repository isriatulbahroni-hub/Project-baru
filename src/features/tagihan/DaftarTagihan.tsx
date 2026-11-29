import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { pesanError } from '../../lib/errors'
import { formatRupiah } from '../../lib/format'
import { buatTagihanBulanIni, daftarTagihan } from './api'
import FormPembayaran from './FormPembayaran'
import { infoStatus } from './status'
import { namaBulan, tglPendek } from './tanggal'
import type { FilterTagihan, TagihanItem } from './types'
import { useMuatData } from './useMuatData'

const FILTER: { nilai: FilterTagihan; label: string }[] = [
  { nilai: 'semua', label: 'Semua' },
  { nilai: 'belum', label: 'Belum' },
  { nilai: 'telat', label: 'Telat' },
  { nilai: 'lunas', label: 'Lunas' },
]

/** Bulan berjalan dan sebelasnya ke belakang, format YYYY-MM, terbaru dulu. */
function daftarPeriode(jumlah = 12): string[] {
  const sekarang = new Date()
  const hasil: string[] = []
  for (let i = 0; i < jumlah; i++) {
    const d = new Date(sekarang.getFullYear(), sekarang.getMonth() - i, 1)
    hasil.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return hasil
}

interface Props {
  kampungId: string
  pemilik: boolean
}

export default function DaftarTagihan({ kampungId, pemilik }: Props) {
  const [filter, setFilter] = useState<FilterTagihan>('semua')
  const [bulan, setBulan] = useState('')
  const [dipilih, setDipilih] = useState<TagihanItem | null>(null)
  const [membuat, setMembuat] = useState(false)
  const [kabar, setKabar] = useState<{ jenis: 'info' | 'error'; teks: string } | null>(null)

  const ambil = useCallback(() => daftarTagihan(kampungId, filter, bulan || null), [kampungId, filter, bulan])
  const { data, loading, error, muatUlang } = useMuatData(ambil)

  const periode = daftarPeriode()
  if (bulan && !periode.includes(bulan)) periode.push(bulan)

  async function buatTagihan() {
    setMembuat(true)
    setKabar(null)
    try {
      const baru = await buatTagihanBulanIni()
      setKabar({
        jenis: 'info',
        teks: baru > 0 ? `${baru} tagihan baru dibuat.` : 'Semua tagihan bulan ini sudah ada.',
      })
      muatUlang()
    } catch (err) {
      setKabar({
        jenis: 'error',
        teks: pesanError(err, 'Gagal membuat tagihan. Pastikan fungsi generate_tagihan_bulanan sudah dipasang di database.'),
      })
    } finally {
      setMembuat(false)
    }
  }

  return (
    <div className="tg">
      <div className="tg-chips" role="group" aria-label="Filter status tagihan">
        {FILTER.map((f) => (
          <button
            key={f.nilai}
            type="button"
            aria-pressed={filter === f.nilai}
            className={filter === f.nilai ? 'tg-chip is-aktif' : 'tg-chip'}
            onClick={() => setFilter(f.nilai)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="tg-baris">
        <label className="tg-bulan">
          <span>Periode</span>
          <select value={bulan} onChange={(e) => setBulan(e.target.value)}>
            <option value="">Semua periode</option>
            {periode.map((p) => (
              <option key={p} value={p}>
                {namaBulan(p)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {pemilik && (
        <button type="button" className="btn btn--sekunder tg-penuh" disabled={membuat} onClick={buatTagihan}>
          {membuat ? 'Membuat…' : 'Buat tagihan bulan ini'}
        </button>
      )}

      {kabar && (
        <p className={kabar.jenis === 'error' ? 'alert alert--error' : 'alert alert--info'} role="status">
          {kabar.teks}
        </p>
      )}

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      {loading && <p className="tg-info">Memuat tagihan…</p>}
      {!loading && !error && data && data.length === 0 && (
        <p className="tg-info">Tidak ada tagihan untuk filter ini.</p>
      )}

      <ul className="tg-daftar">
        {(data ?? []).map((t) => {
          const st = infoStatus(t)
          return (
            <li key={t.id} className={`tg-kartu tg-kartu--${st.kelas}`}>
              <div className="tg-kartu__atas">
                <div>
                  <strong>{t.namaPenghuni}</strong>
                  <div className="tg-kecil">
                    {t.kodeKamar ? `Kamar ${t.kodeKamar} · ` : ''}
                    {namaBulan(t.periode.slice(0, 7))}
                  </div>
                </div>
                <span className={`tg-lencana tg-lencana--${st.kelas}`}>{st.label}</span>
              </div>
              <dl className="tg-rincian">
                <div>
                  <dt>Tagihan</dt>
                  <dd>{formatRupiah(t.jumlah)}</dd>
                </div>
                <div>
                  <dt>Sisa</dt>
                  <dd
                    className={
                      t.sisa === 0 ? 'tg-rincian__sisa--nol' : st.kelas === 'telat' ? 'tg-rincian__sisa--telat' : undefined
                    }
                  >
                    {formatRupiah(t.sisa)}
                  </dd>
                </div>
                <div>
                  <dt>Jatuh tempo</dt>
                  <dd>{tglPendek(t.jatuhTempo)}</dd>
                </div>
              </dl>
              {pemilik && (
                <div className="tg-aksi">
                  {t.sisa > 0 && t.status !== 'lunas' && (
                    <>
                      <button type="button" className="btn" onClick={() => setDipilih(t)}>
                        Catat pembayaran
                      </button>
                      <Link className="btn btn--sekunder" to="/notifikasi?tab=pengingat">
                        Ingatkan
                      </Link>
                    </>
                  )}
                  {t.dibayar > 0 && (
                    <button type="button" className="btn btn--link" onClick={() => setDipilih(t)}>
                      Riwayat
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {dipilih && (
        <FormPembayaran
          tagihan={dipilih}
          kampungId={kampungId}
          onTutup={() => setDipilih(null)}
          onTersimpan={() => {
            setDipilih(null)
            muatUlang()
          }}
        />
      )}
    </div>
  )
}
