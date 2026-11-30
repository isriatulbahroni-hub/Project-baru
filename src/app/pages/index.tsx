import { Link } from 'react-router-dom'
import { useAkses } from '../../features/akses'
import { Dasbor } from '../../features/dasbor'
import { PortalPenghuni } from '../../features/portal'

/** Beranda mengikuti mode dan peran: dasbor untuk pengelola/staf/auditor, portal untuk penghuni. */
export const BerandaPage = () => {
  const { loading, mode, peran } = useAkses()
  return (
    <section>
      <h1>Beranda</h1>
      {loading ? (
        <p>Memuat…</p>
      ) : mode === 'penghuni' ? (
        <PortalPenghuni />
      ) : peran === null ? (
        <p className="alert alert--info">
          Belum ada kos di akunmu. <Link to="/kos">Buat kos pertamamu</Link>, atau minta pemilik kos menambahkanmu ke tim.
        </p>
      ) : peran === 'teknisi' ? (
        <p className="alert alert--info">
          Kamu terdaftar sebagai teknisi. Tiket perawatan yang ditugaskan kepadamu akan tampil di sini.
        </p>
      ) : (
        <Dasbor />
      )}
    </section>
  )
}

export const NotFoundPage = () => (
  <section className="placeholder">
    <h1>Halaman tidak ditemukan</h1>
    <Link to="/">Kembali ke Beranda</Link>
  </section>
)
