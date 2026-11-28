import { Link } from 'react-router-dom'
import { LevelKos } from '../../features/game'

/** Beranda: ringkasan kampung. Kartu level hanya tampil untuk pemilik kos. */
export const BerandaPage = () => (
  <section>
    <h1>Beranda</h1>
    <LevelKos />
    <p>
      <Link to="/dunia" className="tautan-dunia">
        🌍 Masuk ke Dunia
      </Link>
    </p>
    <p className="placeholder">
      Kelola kamar dan penghuni di <Link to="/kos">Kos</Link>, pantau pembayaran di{' '}
      <Link to="/tagihan">Tagihan</Link>.
    </p>
  </section>
)

export const NotFoundPage = () => (
  <section className="placeholder">
    <h1>Halaman tidak ditemukan</h1>
    <Link to="/">Kembali ke Beranda</Link>
  </section>
)
