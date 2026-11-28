import { useEffect, useState } from 'react'
import { pesanError } from '../../lib/errors'

interface Hasil<T> {
  sumber: () => Promise<T>
  versi: number
  data: T | null
  error: string | null
}

/**
 * Muat data async. Pembungkus `ambil` harus stabil (useCallback) dan berganti bila parameternya berganti.
 * `loading` dihitung dari perbandingan sumber/versi, jadi tidak ada setState sinkron di dalam effect.
 * (Salinan pola dari fitur tagihan; layak dipindah ke src/lib bila dipakai lebih banyak fitur.)
 */
export function useMuatData<T>(ambil: () => Promise<T>) {
  const [hasil, setHasil] = useState<Hasil<T> | null>(null)
  const [versi, setVersi] = useState(0)

  useEffect(() => {
    let aktif = true
    ambil()
      .then((data) => {
        if (aktif) setHasil({ sumber: ambil, versi, data, error: null })
      })
      .catch((err: unknown) => {
        if (aktif) setHasil({ sumber: ambil, versi, data: null, error: pesanError(err, 'Gagal memuat dasbor. Coba lagi.') })
      })
    return () => {
      aktif = false
    }
  }, [ambil, versi])

  const loading = !hasil || hasil.sumber !== ambil || hasil.versi !== versi
  return {
    data: hasil?.data ?? null,
    error: loading ? null : (hasil?.error ?? null),
    loading,
    muatUlang: () => setVersi((v) => v + 1),
  }
}
