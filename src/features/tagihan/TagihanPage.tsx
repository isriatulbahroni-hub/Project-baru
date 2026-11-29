import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AntrianBukti } from '../bukti'
import { CaraBayar, FormInfoBayar } from '../infobayar'
import { KeuanganPanel } from '../keuangan'
import DaftarTagihan from './DaftarTagihan'
import PanelLaporan from './PanelLaporan'
import { useKampung } from './useKampung'
import './tagihan.css'

type Tab = 'daftar' | 'laporan' | 'keuangan' | 'infobayar'

const TAB: { nilai: Tab; label: string }[] = [
  { nilai: 'daftar', label: 'Daftar' },
  { nilai: 'laporan', label: 'Laporan' },
  { nilai: 'keuangan', label: 'Keuangan' },
  { nilai: 'infobayar', label: 'Cara bayar' },
]

function tabDariUrl(nilai: string | null): Tab {
  return TAB.find((t) => t.nilai === nilai)?.nilai ?? 'daftar'
}

export default function TagihanPage() {
  const { kampung, loading, error } = useKampung()
  const [params] = useSearchParams()
  const [tab, setTab] = useState<Tab>(() => tabDariUrl(params.get('tab')))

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
          {TAB.map((t) => (
            <button
              key={t.nilai}
              type="button"
              role="tab"
              aria-selected={tab === t.nilai}
              className={tab === t.nilai ? 'tg-tab is-aktif' : 'tg-tab'}
              onClick={() => setTab(t.nilai)}
            >
              {t.label}
            </button>
          ))}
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
