import { useCallback } from 'react'
import { useAuth } from '../auth'
import { ambilKampungAktif } from './api'
import { useMuatData } from './useMuatData'

/** Kampung aktif milik pengguna yang sedang login. */
export function useKampung() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const ambil = useCallback(async () => (userId ? ambilKampungAktif(userId) : null), [userId])
  const { data, loading, error } = useMuatData(ambil)
  return { kampung: data, loading, error }
}
