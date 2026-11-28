import './game.css'
import KartuLevel from './KartuLevel'
import { useGame } from './useGame'

/**
 * Kartu level kos yang siap dipasang di dashboard (tanpa props).
 * Memuat datanya sendiri; tidak menampilkan apa-apa bila pengguna belum punya kos atau bukan pemilik.
 */
export default function LevelKos() {
  const { loading, error, kampung, ringkasan } = useGame()

  if (loading) {
    return (
      <p className="gm-kecil" aria-live="polite">
        Memuat level kos…
      </p>
    )
  }
  if (error) {
    return (
      <p className="alert alert--error" role="alert">
        {error}
      </p>
    )
  }
  if (!kampung || !ringkasan || !kampung.pemilik) return null
  return <KartuLevel nama={kampung.nama} level={ringkasan.level} />
}
