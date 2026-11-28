import { lazy, Suspense, useEffect, useState } from 'react'
import { pesanError } from '../../lib/errors'
import BatasGalat from './BatasGalat'
import { muatDataKos } from './muat'
import type { DataKos } from './tipe'
import './dunia.css'

const DuniaCanvas = lazy(() => import('./DuniaCanvas'))

const DATA_KOSONG: DataKos = { namaKampung: null, kamar: [] }

type Status = { tahap: 'muat' } | { tahap: 'siap'; data: DataKos; galat: string | null }

export default function DuniaPage() {
  const [status, setStatus] = useState<Status>({ tahap: 'muat' })

  useEffect(() => {
    let batal = false
    muatDataKos()
      .then((data) => {
        if (!batal) setStatus({ tahap: 'siap', data, galat: null })
      })
      .catch((err: unknown) => {
        if (!batal) {
          setStatus({
            tahap: 'siap',
            data: DATA_KOSONG,
            galat: pesanError(err, 'Data kos gagal dimuat. Dunia tetap ditampilkan tanpa kamar.'),
          })
        }
      })
    return () => {
      batal = true
    }
  }, [])

  return (
    <section className="dunia">
      <h1>Dunia</h1>
      {status.tahap === 'muat' ? (
        <p className="placeholder">Memuat dunia…</p>
      ) : (
        <>
          {status.galat ? <p className="alert alert--warn">{status.galat}</p> : null}
          <BatasGalat
            cadangan={<p className="alert alert--warn">Perangkat atau browser ini belum mendukung grafis 3D (WebGL).</p>}
          >
            <Suspense fallback={<p className="placeholder">Menyiapkan dunia 3D…</p>}>
              <DuniaCanvas data={status.data} />
            </Suspense>
          </BatasGalat>
          <p className="dunia__petunjuk">Geser untuk memutar · cubit untuk zoom · dua jari untuk menggeser</p>
        </>
      )}
    </section>
  )
}
