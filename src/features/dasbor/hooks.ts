import { useCallback, useMemo, useState } from 'react'
import { useAuth } from '../auth'
import { peranGabungan } from './akses'
import { ambilProperti, ambilRingkasan } from './api'
import type { PeranDasbor, Properti, RingkasanDasbor } from './tipe'
import { useMuatData } from './useMuatData'

/** Properti milik pengguna yang login. Daftar kosong berarti bukan pengelola (dasbor tidak tampil). */
export function useProperti() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const ambil = useCallback(async () => (userId ? ambilProperti(userId) : []), [userId])
  return { ...useMuatData(ambil), userId }
}

export const SEMUA = 'semua'
const KUNCI_PILIHAN = 'kampung-master:dasbor:properti'

function bacaPilihan(userId: string | null): string {
  try {
    const mentah = window.localStorage.getItem(`${KUNCI_PILIHAN}:${userId ?? ''}`)
    return mentah || SEMUA
  } catch {
    return SEMUA
  }
}

/** Pilihan properti (satu kos atau gabungan). Diingat per pengguna di perangkat ini; id yang sudah tidak ada jatuh ke gabungan. */
export function usePilihanProperti(userId: string | null, properti: Properti[]) {
  const [pilihanMentah, setPilihanMentah] = useState(() => bacaPilihan(userId))
  const pilihan = properti.some((p) => p.id === pilihanMentah) ? pilihanMentah : SEMUA

  const ubah = useCallback(
    (nilai: string) => {
      setPilihanMentah(nilai)
      try {
        window.localStorage.setItem(`${KUNCI_PILIHAN}:${userId ?? ''}`, nilai)
      } catch {
        // penyimpanan tidak tersedia: pilihan hanya berlaku selama halaman terbuka
      }
    },
    [userId],
  )

  const kampungIds = useMemo(
    () => (pilihan === SEMUA ? properti.map((p) => p.id) : [pilihan]),
    [pilihan, properti],
  )
  return { pilihan, ubah, kampungIds }
}

interface IsiDasbor {
  ringkasan: RingkasanDasbor | null
  peran: PeranDasbor
}

/** Ringkasan (dihitung di server) dan peran pengguna untuk properti yang dipilih. */
export function useIsiDasbor(kampungIds: string[]) {
  const kunci = kampungIds.join(',')
  const ambil = useCallback(async (): Promise<IsiDasbor> => {
    const ids = kunci ? kunci.split(',') : []
    const [ringkasan, peran] = await Promise.all([ambilRingkasan(ids), peranGabungan(ids)])
    return { ringkasan, peran }
  }, [kunci])
  return useMuatData(ambil)
}
