import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth'
import { ambilKonteks } from './api'
import { useMuat } from './hooks'
import PengingatTab from './PengingatTab'
import PengumumanTab from './PengumumanTab'
import PerbaikanTab from './PerbaikanTab'
import './notifikasi.css'

type Tab = 'pengingat' | 'pengumuman' | 'perbaikan'

const DAFTAR_SEMUA_TAB: Tab[] = ['pengingat', 'pengumuman', 'perbaikan']

const LABEL_TAB: Record<Tab, string> = {
  pengingat: 'Pengingat',
  pengumuman: 'Pengumuman',
  perbaikan: 'Perbaikan',
}

export default function NotifikasiPage() {
  const { user } = useAuth()
  const userId = user?.id ?? ''
  const hasil = useMuat(() => ambilKonteks(userId).then((konteks) => ({ konteks })), userId)
  const [params] = useSearchParams()
  // ?tab=... dipakai tautan dari dasbor; tab yang tidak dikenal diabaikan.
  const [pilihan, setPilihan] = useState<Tab | null>(() => DAFTAR_SEMUA_TAB.find((t) => t === params.get('tab')) ?? null)

  const konteks = hasil.data?.konteks ?? null
  const pemilik = konteks?.peran === 'pemilik'
  const tab: Tab = pilihan && (pemilik || pilihan !== 'pengingat') ? pilihan : pemilik ? 'pengingat' : 'pengumuman'
  const daftarTab: Tab[] = pemilik ? ['pengingat', 'pengumuman', 'perbaikan'] : ['pengumuman', 'perbaikan']

  return (
    <div className="notif">
      <h1>Notifikasi</h1>
      {hasil.loading && <p className="notif-kecil">Memuat…</p>}
      {hasil.error && (
        <p className="alert alert--error">
          {hasil.error}{' '}
          <button type="button" className="btn btn--link" onClick={hasil.muatUlang}>
            Coba lagi
          </button>
        </p>
      )}
      {hasil.data && !konteks && (
        <p className="alert alert--info">
          Akunmu belum terhubung ke kos. Pemilik membuat kos lewat menu Kos; penghuni perlu ditautkan oleh pemilik kos.
        </p>
      )}
      {konteks && (
        <>
          <div className="notif-tab" role="tablist">
            {daftarTab.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                className={`notif-tab__item${tab === t ? ' is-aktif' : ''}`}
                onClick={() => setPilihan(t)}
              >
                {LABEL_TAB[t]}
              </button>
            ))}
          </div>
          {tab === 'pengingat' && pemilik && (
            <PengingatTab kampungId={konteks.kampungId} namaKampung={konteks.namaKampung} userId={userId} />
          )}
          {tab === 'pengumuman' && <PengumumanTab kampungId={konteks.kampungId} userId={userId} bisaMenulis={pemilik} />}
          {tab === 'perbaikan' && <PerbaikanTab konteks={konteks} />}
        </>
      )}
    </div>
  )
}
