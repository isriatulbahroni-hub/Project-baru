import { useState } from 'react'
import { AntrianBukti } from '../bukti'
import { CaraBayar, FormInfoBayar } from '../infobayar'
import { KeuanganPanel } from '../keuangan'
import DaftarTagihan from './DaftarTagihan'
import PanelLaporan from './PanelLaporan'
import { useKampung } from './useKampung'
import './tagihan.css'

type Tab = 'daftar' | 'laporan' | 'keuangan' | 'infobayar'

export default function TagihanPage() {
  const { kampung, loading, error } = useKampung()
  const [tab, setTab] = useState<Tab>('daftar')

  if (loading) return <p className="tg-info">Memuat…</p>
  if (error) {
    return (
      <p className="alert alert--error" role="alert">
        {error}
      </p>
    )
  }
  if (!kampung) {
    return (
      <section className="tg">
        <h1>Tagihan</h1>
        <p className="alert alert--info">Belum ada kos yang terhubung dengan akunmu.</p>
      </section>
    )
  }

  return (
    <section className="tg">
      <h1>Tagihan</h1>

      {kampung.pemilik && (
        <div className="tg-tabs" role="tablist" aria-label="Bagian tagihan">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'daftar'}
            className={tab === 'daftar' ? 'tg-tab is-aktif' : 'tg-tab'}
            onClick={() => setTab('daftar')}
          >
            Daftar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'laporan'}
            className={tab === 'laporan' ? 'tg-tab is-aktif' : 'tg-tab'}
            onClick={() => setTab('laporan')}
          >
            Laporan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'keuangan'}
            className={tab === 'keuangan' ? 'tg-tab is-aktif' : 'tg-tab'}
            onClick={() => setTab('keuangan')}
          >
            Keuangan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'infobayar'}
            className={tab === 'infobayar' ? 'tg-tab is-aktif' : 'tg-tab'}
            onClick={() => setTab('infobayar')}
          >
            Cara bayar
          </button>
        </div>
      )}

      {kampung.pemilik && tab === 'laporan' ? (
        <PanelLaporan kampungId={kampung.id} />
      ) : kampung.pemilik && tab === 'keuangan' ? (
        <KeuanganPanel kampungId={kampung.id} />
      ) : kampung.pemilik && tab === 'infobayar' ? (
        <FormInfoBayar kampungId={kampung.id} />
      ) : (
        <>
          {!kampung.pemilik && <CaraBayar kampungId={kampung.id} />}
          {kampung.pemilik && <AntrianBukti kampungId={kampung.id} />}
          <DaftarTagihan kampungId={kampung.id} pemilik={kampung.pemilik} />
        </>
      )}
    </section>
  )
}
