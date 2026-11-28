import { useCallback } from 'react'
import { useMuatData } from '../../lib/useMuatData'
import { useAuth } from '../auth'
import { ambilPortal } from './api'

/** Data portal untuk pengguna yang login. `data` null bila bukan penghuni aktif. */
export function usePortal() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const ambil = useCallback(async () => (userId ? ambilPortal(userId) : null), [userId])
  return useMuatData(ambil)
}
