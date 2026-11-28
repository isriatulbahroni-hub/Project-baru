import { useCallback } from 'react'
import { useAuth } from '../auth'
import { ambilDasbor } from './api'
import { useMuatData } from './useMuatData'

/** Data dasbor untuk pengguna yang login. `data` null bila bukan pemilik kos. */
export function useDasbor() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const ambil = useCallback(async () => (userId ? ambilDasbor(userId) : null), [userId])
  return useMuatData(ambil)
}
