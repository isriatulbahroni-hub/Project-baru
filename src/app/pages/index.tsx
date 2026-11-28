import { Link } from 'react-router-dom'
import { Dasbor } from '../../features/dasbor'
import { PortalPenghuni } from '../../features/portal'

/** Beranda. Pemilik melihat dasbor kos; penghuni melihat portal penghuni. */
export const BerandaPage = () => (
  <section>
    <h1>Beranda</h1>
    <Dasbor />
    <PortalPenghuni />
  </section>
)

export const NotFoundPage = () => (
  <section className="placeholder">
    <h1>Halaman tidak ditemukan</h1>
    <Link to="/">Kembali ke Beranda</Link>
  </section>
)
