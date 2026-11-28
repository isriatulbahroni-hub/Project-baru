import { useCallback, useEffect, useState } from 'react'
import { pesanError } from '../../lib/errors'
import { useAuth } from '../auth'
import { muatGame } from './muat'
import type { StatusGame } from './muat'

interface Hasil {
  kunci: string
  status: StatusGame | null
  error: string | null
}

/**
 * Muat kos, data nyata, dan ringkasan game pengguna yang login.
 * Untuk pemilik kos, XP baru ikut ditulis ke xp_events saat memuat.
 */
export function useGame() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [versi, setVersi] = useState(0)
  const [hasil, setHasil] = useState<Hasil | null>(null)
  const kunci = `${userId ?? ''}:${versi}`

  useEffect(() => {
    if (!userId) return
    let aktif = true
    muatGame(userId)
      .then((status) => {
        if (aktif) setHasil({ kunci, status, error: null })
      })
      .catch((err: unknown) => {
        if (aktif) setHasil({ kunci, status: null, error: pesanError(err, 'Gagal memuat data game. Coba lagi.') })
      })
    return () => {
      aktif = false
    }
  }, [userId, kunci])

  const aktual = hasil !== null && hasil.kunci === kunci ? hasil : null
  const muatUlang = useCallback(() => setVersi((v) => v + 1), [])

  return {
    loading: userId !== null && aktual === null,
    error: aktual?.error ?? null,
    kampung: aktual?.status?.kampung ?? null,
    ringkasan: aktual?.status?.ringkasan ?? null,
    peringatan: aktual?.status?.peringatan ?? null,
    muatUlang,
  }
}
