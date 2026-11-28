import { useCallback, useEffect, useState } from 'react'
import type { Kampung } from '../../lib/types'
import { ambilKamar, ambilKampungKos, ambilKontrak, ambilPenghuni, pesanKos } from './api'
import type { KosData } from './tipe'

/** Kos milik pengguna yang login. `kampung` null + tanpa error = belum punya kos. */
export function useKampungKos() {
  const [hasil, setHasil] = useState<{ kampung: Kampung | null } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [versi, setVersi] = useState(0)

  useEffect(() => {
    let aktif = true
    ambilKampungKos()
      .then((kampung) => {
        if (!aktif) return
        setHasil({ kampung })
        setError(null)
      })
      .catch((err: unknown) => {
        if (aktif) setError(pesanKos(err))
      })
    return () => {
      aktif = false
    }
  }, [versi])

  const muatUlang = useCallback(() => setVersi((v) => v + 1), [])
  const setKampung = useCallback((kampung: Kampung) => setHasil({ kampung }), [])

  return {
    kampung: hasil?.kampung ?? null,
    loading: hasil === null && error === null,
    error,
    muatUlang,
    setKampung,
  }
}

/** Kamar, penghuni, dan kontrak sebuah kos. Panggil `muatUlang` setelah ada perubahan. */
export function useKosData(kampungId: string) {
  const [data, setData] = useState<KosData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [versi, setVersi] = useState(0)

  useEffect(() => {
    let aktif = true
    Promise.all([ambilKamar(kampungId), ambilPenghuni(kampungId), ambilKontrak(kampungId)])
      .then(([kamar, penghuni, kontrak]) => {
        if (!aktif) return
        setData({ kamar, penghuni, kontrak })
        setError(null)
      })
      .catch((err: unknown) => {
        if (aktif) setError(pesanKos(err))
      })
    return () => {
      aktif = false
    }
  }, [kampungId, versi])

  const muatUlang = useCallback(() => setVersi((v) => v + 1), [])

  return { data, error, loading: data === null && error === null, muatUlang }
}
