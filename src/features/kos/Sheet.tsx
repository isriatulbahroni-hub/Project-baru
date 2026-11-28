import { useEffect, type ReactNode } from 'react'

interface Props {
  judul: string
  onTutup: () => void
  children: ReactNode
}

/** Panel yang naik dari bawah layar (nyaman di HP). Tutup dengan tombol, ketuk latar, atau Esc. */
export default function Sheet({ judul, onTutup, children }: Props) {
  useEffect(() => {
    const tekanTombol = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onTutup()
    }
    document.addEventListener('keydown', tekanTombol)
    return () => document.removeEventListener('keydown', tekanTombol)
  }, [onTutup])

  return (
    <div className="kos-sheet__lapis" onClick={onTutup}>
      <div
        className="kos-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={judul}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kos-sheet__kepala">
          <h2>{judul}</h2>
          <button type="button" className="btn btn--link" onClick={onTutup}>
            Tutup
          </button>
        </div>
        <div className="kos-sheet__isi">{children}</div>
      </div>
    </div>
  )
}
