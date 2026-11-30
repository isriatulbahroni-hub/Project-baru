import { useCallback, useState, type ReactNode } from 'react'
import type { Kampung } from '../../lib/types'
import { useAkses } from '../akses'
import BuatKos from './BuatKos'
import DaftarKamar from './DaftarKamar'
import DaftarPenghuni from './DaftarPenghuni'
import DenahKamar from './DenahKamar'
import DetailKamar from './DetailKamar'
import DetailPenghuni from './DetailPenghuni'
import FormCheckIn from './FormCheckIn'
import FormCheckOut from './FormCheckOut'
import FormKamar from './FormKamar'
import FormKontrak from './FormKontrak'
import FormPenghuni from './FormPenghuni'
import { useKampungKos, useKosData } from './hooks'
import Sheet from './Sheet'
import type { SheetState } from './tipe'
import { petaKontrakAktif } from './util'
import './kos.css'

type Tab = 'denah' | 'kamar' | 'penghuni'

const LABEL_TAB: { nilai: Tab; label: string }[] = [
  { nilai: 'denah', label: 'Denah' },
  { nilai: 'kamar', label: 'Kamar' },
  { nilai: 'penghuni', label: 'Penghuni' },
]

/** Halaman modul kos (rute /kos): denah kamar, kelola kamar, kelola penghuni. */
export default function KosPage() {
  const { kampung, loading, error, muatUlang, setKampung } = useKampungKos()
  const { muatUlang: muatUlangAkses } = useAkses()

  if (loading) return <p className="kos-teks-kecil">Memuat data kos…</p>
  if (error) {
    return (
      <div className="kos-form">
        <p className="alert alert--error" role="alert">
          {error}
        </p>
        <button type="button" className="btn" onClick={muatUlang}>
          Coba lagi
        </button>
      </div>
    )
  }
  if (!kampung) {
    return (
      <BuatKos
        onSelesai={(k) => {
          setKampung(k)
          // Trigger database menjadikan pembuatnya pemilik; muat ulang agar menu dan peran ikut berubah.
          muatUlangAkses()
        }}
      />
    )
  }
  return <KosIsi kampung={kampung} />
}

function KosIsi({ kampung }: { kampung: Kampung }) {
  const { data, error, loading, muatUlang } = useKosData(kampung.id)
  const [tab, setTab] = useState<Tab>('denah')
  const [sheet, setSheet] = useState<SheetState | null>(null)

  const tutup = useCallback(() => setSheet(null), [])
  const selesai = useCallback(() => {
    setSheet(null)
    muatUlang()
  }, [muatUlang])

  function panel(): { judul: string; isi: ReactNode } | null {
    if (!data || !sheet) return null
    const kamarPerId = new Map(data.kamar.map((k) => [k.id, k]))
    const penghuniPerId = new Map(data.penghuni.map((p) => [p.id, p]))

    switch (sheet.jenis) {
      case 'detailKamar': {
        const kamar = kamarPerId.get(sheet.roomId)
        if (!kamar) return null
        const kontrak = petaKontrakAktif(data.kontrak).get(kamar.id)
        const penghuni =
          (kontrak ? penghuniPerId.get(kontrak.tenant_id) : undefined) ??
          data.penghuni.find((p) => p.room_id === kamar.id && p.status === 'aktif')
        return {
          judul: `Kamar ${kamar.kode}`,
          isi: (
            <DetailKamar
              kamar={kamar}
              kontrak={kontrak}
              penghuni={penghuni}
              onBuka={setSheet}
              onSelesai={selesai}
            />
          ),
        }
      }
      case 'formKamar': {
        const kamar = sheet.roomId ? kamarPerId.get(sheet.roomId) : undefined
        return {
          judul: kamar ? `Ubah kamar ${kamar.kode}` : 'Tambah kamar',
          isi: <FormKamar kampungId={kampung.id} kamar={kamar} onSelesai={selesai} onBatal={tutup} />,
        }
      }
      case 'detailPenghuni': {
        const penghuni = penghuniPerId.get(sheet.tenantId)
        if (!penghuni) return null
        return {
          judul: 'Detail penghuni',
          isi: (
            <DetailPenghuni
              penghuni={penghuni}
              kontrak={data.kontrak.filter((k) => k.tenant_id === penghuni.id)}
              kamarPerId={kamarPerId}
              onBuka={setSheet}
              onSelesai={selesai}
            />
          ),
        }
      }
      case 'formPenghuni': {
        const penghuni = sheet.tenantId ? penghuniPerId.get(sheet.tenantId) : undefined
        return {
          judul: penghuni ? 'Ubah penghuni' : 'Tambah penghuni',
          isi: (
            <FormPenghuni
              kampungId={kampung.id}
              penghuni={penghuni}
              kamar={data.kamar}
              onSelesai={selesai}
              onBatal={tutup}
            />
          ),
        }
      }
      case 'checkIn':
        return {
          judul: 'Check-in',
          isi: (
            <FormCheckIn
              kampungId={kampung.id}
              kamar={data.kamar}
              penghuni={data.penghuni}
              roomId={sheet.roomId}
              tenantId={sheet.tenantId}
              onSelesai={selesai}
              onBatal={tutup}
            />
          ),
        }
      case 'checkOut': {
        const kontrak = data.kontrak.find((k) => k.id === sheet.leaseId)
        if (!kontrak) return null
        return {
          judul: 'Check-out',
          isi: (
            <FormCheckOut
              kontrak={kontrak}
              penghuni={penghuniPerId.get(kontrak.tenant_id)}
              kamar={kamarPerId.get(kontrak.room_id)}
              onSelesai={selesai}
              onBatal={tutup}
            />
          ),
        }
      }
      case 'kontrak': {
        const kontrak = data.kontrak.find((k) => k.id === sheet.leaseId)
        if (!kontrak) return null
        return {
          judul: 'Ubah kontrak sewa',
          isi: <FormKontrak kontrak={kontrak} onSelesai={selesai} onBatal={tutup} />,
        }
      }
    }
  }

  const aktif = panel()

  return (
    <div>
      <div className="kos-kepala">
        <h1>{kampung.nama}</h1>
        {tab === 'penghuni' ? (
          <button type="button" className="btn" onClick={() => setSheet({ jenis: 'formPenghuni' })}>
            + Penghuni
          </button>
        ) : (
          <button type="button" className="btn" onClick={() => setSheet({ jenis: 'formKamar' })}>
            + Kamar
          </button>
        )}
      </div>

      <div className="kos-tab" role="tablist">
        {LABEL_TAB.map((t) => (
          <button
            type="button"
            key={t.nilai}
            role="tab"
            aria-selected={tab === t.nilai}
            className={tab === t.nilai ? 'is-aktif' : ''}
            onClick={() => setTab(t.nilai)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="kos-form">
          <p className="alert alert--error" role="alert">
            {error}
          </p>
          <button type="button" className="btn btn--sekunder" onClick={muatUlang}>
            Coba lagi
          </button>
        </div>
      )}

      {!data && loading && <p className="kos-teks-kecil">Memuat data…</p>}

      {data && tab === 'denah' && (
        <DenahKamar kamar={data.kamar} penghuni={data.penghuni} kontrak={data.kontrak} onBuka={setSheet} />
      )}
      {data && tab === 'kamar' && <DaftarKamar kamar={data.kamar} onBuka={setSheet} />}
      {data && tab === 'penghuni' && (
        <DaftarPenghuni
          penghuni={data.penghuni}
          kamar={data.kamar}
          kontrak={data.kontrak}
          onBuka={setSheet}
        />
      )}

      {aktif && (
        <Sheet judul={aktif.judul} onTutup={tutup}>
          {aktif.isi}
        </Sheet>
      )}
    </div>
  )
}
