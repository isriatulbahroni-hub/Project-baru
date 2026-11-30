import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useMuatData } from '../../lib/useMuatData'
import { useAuth } from '../auth'
import { ambilKonteksAkses, bacaTersimpan, simpanTersimpan, type KonteksAkses } from './api'
import { menuUntuk, type ItemMenu, type ModeTampilan, type PeranKampung } from './izin'

interface AksesState extends KonteksAkses {
  loading: boolean
  error: string | null
  /** Menu bawah menurut mode dan peran. */
  menu: ItemMenu[]
  /** true bila pengguna punya keanggotaan kampung DAN penghuni aktif, sehingga boleh berganti mode. */
  bisaGantiMode: boolean
  ubahMode: (mode: ModeTampilan) => void
  ubahKampung: (kampungId: string) => void
  muatUlang: () => void
}

const KOSONG: KonteksAkses = { keanggotaan: [], adalahPenghuni: false, kampungAktif: null, peran: null, mode: 'penghuni' }

const AksesContext = createContext<AksesState | undefined>(undefined)

export function AksesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  // Pilihan terakhir dibaca ulang saat pengguna berganti; versi dinaikkan setiap pilihan diubah agar data dimuat lagi.
  const [versiPilihan, setVersiPilihan] = useState(0)
  const ambil = useCallback(
    async () => (userId ? ambilKonteksAkses(userId) : KOSONG),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId, versiPilihan],
  )
  const { data, loading, error, muatUlang } = useMuatData(ambil)

  const ubahMode = useCallback(
    (mode: ModeTampilan) => {
      const lama = bacaTersimpan(userId)
      simpanTersimpan(userId, { ...lama, mode })
      setVersiPilihan((v) => v + 1)
    },
    [userId],
  )

  const ubahKampung = useCallback(
    (kampungId: string) => {
      const lama = bacaTersimpan(userId)
      simpanTersimpan(userId, { ...lama, kampung: kampungId })
      setVersiPilihan((v) => v + 1)
    },
    [userId],
  )

  const nilai = useMemo<AksesState>(() => {
    const ctx = data ?? KOSONG
    return {
      ...ctx,
      loading,
      error,
      menu: menuUntuk(ctx.peran, ctx.mode),
      bisaGantiMode: ctx.keanggotaan.length > 0 && ctx.adalahPenghuni,
      ubahMode,
      ubahKampung,
      muatUlang,
    }
  }, [data, loading, error, ubahMode, ubahKampung, muatUlang])

  return <AksesContext.Provider value={nilai}>{children}</AksesContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAkses(): AksesState {
  const ctx = useContext(AksesContext)
  if (!ctx) throw new Error('useAkses harus dipakai di dalam <AksesProvider>')
  return ctx
}

export type { PeranKampung }
