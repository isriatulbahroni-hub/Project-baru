import { useCallback, useEffect, useRef, useState } from 'react'
import { pesanError } from '../../lib/errors'

/**
 * Muat data async. `kunci` = ubah nilainya untuk memuat ulang otomatis (mis. id kampung);
 * `muatUlang()` untuk memuat ulang manual setelah ada perubahan.
 */
export function useMuat<T>(ambil: () => Promise<T>, kunci: string) {
  const ambilRef = useRef(ambil)
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [versi, setVersi] = useState(0)

  useEffect(() => {
    ambilRef.current = ambil
  })

  useEffect(() => {
    let aktif = true
    ambilRef
      .current()
      .then((hasil) => {
        if (!aktif) return
        setData(hasil)
        setError(null)
      })
      .catch((err: unknown) => {
        if (aktif) setError(pesanError(err, 'Gagal memuat data. Coba lagi.'))
      })
    return () => {
      aktif = false
    }
  }, [kunci, versi])

  const muatUlang = useCallback(() => setVersi((v) => v + 1), [])
  return { data, error, loading: data === null && error === null, muatUlang }
}
