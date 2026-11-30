import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AntrianBukti } from '../bukti'
import { CaraBayar, FormInfoBayar } from '../infobayar'
import { KeuanganPanel } from '../keuangan'
import DaftarTagihan from './DaftarTagihan'
import PanelLaporan from './PanelLaporan'
import type { KampungAktif } from './types'
import { useKampung } from './useKampung'
import './tagihan.css'

type Tab = 'daftar' | 'laporan' | 'keuangan' | 'infobayar'

const TAB: { nilai: Tab; label: string }[] = [
  { nilai: 'daftar', label: 'Daftar' },
  { nilai: 'laporan', label: 'Laporan' },
  { nilai: 'keuangan', label: 'Keuangan' },
  { nilai: 'infobayar', label: 'Cara bayar' },
]

/** Tab yang boleh dibuka: staf tidak melihat keuangan, auditor tidak mengubah info bayar. */
function tabBoleh(nilai: Tab, k: KampungAktif): boolean {
  if (!k.kelola) return false
  if (nilai === 'keuangan') return k.bolehKeuangan
  if (nilai === 'infobayar') return k.bolehKelolaKeuangan
  return true
}

function tabDariUrl(nilai: string | null): Tab {
  return TAB.find((t) => t.nilai === nilai)?.nilai ?? 'daftar'
}

export default function TagihanPage() {
  const { kampung, loading, error } = useKampung()
  const [params] = useSearchParams()
  const [tabPilihan, setTab] = useState<Tab>(() => tabDariUrl(params.get('tab')))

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

  const tabTersedia = TAB.filter((t) => tabBoleh(t.nilai, kampung))
  const tab: Tab = tabTersedia.some((t) => t.nilai === tabPilihan) ? tabPilihan : 'daftar'

  return (
    <section className="tg">
      <h1>Tagihan</h1>

      {kampung.kelola && (
        <div className="tg-tabs" role="tablist" aria-label="Bagian tagihan">
          {tabTersedia.map((t) => (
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

      {kampung.kelola && tab === 'laporan' ? (
        <PanelLaporan kampungId={kampung.id} />
      ) : kampung.kelola && tab === 'keuangan' ? (
        <KeuanganPanel kampungId={kampung.id} />
      ) : kampung.kelola && tab === 'infobayar' ? (
        <FormInfoBayar kampungId={kampung.id} />
      ) : (
        <>
          {!kampung.kelola && <CaraBayar kampungId={kampung.id} />}
          {kampung.pemilik && <AntrianBukti kampungId={kampung.id} />}
          <DaftarTagihan kampungId={kampung.id} pemilik={kampung.pemilik} />
        </>
      )}
    </section>
  )
}
