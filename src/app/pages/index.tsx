import { Link } from 'react-router-dom'
import Placeholder from './Placeholder'

export const BerandaPage = () => <Placeholder judul="Beranda" catatan="Ringkasan kampung kamu akan tampil di sini." />
export const KosPage = () => <Placeholder judul="Kos" />
export const TagihanPage = () => <Placeholder judul="Tagihan" />
export const NotifikasiPage = () => <Placeholder judul="Notifikasi" />
export const GamePage = () => <Placeholder judul="Game" />
export const NotFoundPage = () => (
  <section className="placeholder">
    <h1>Halaman tidak ditemukan</h1>
    <Link to="/">Kembali ke Beranda</Link>
  </section>
)
