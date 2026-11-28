import type { ReactNode } from 'react'

/** Panel yang muncul dari bawah layar (nyaman untuk ibu jari di ponsel). */
export default function Lembar({ judul, onTutup, children }: { judul: string; onTutup: () => void; children: ReactNode }) {
  return (
    <div className="notif-lembar" role="dialog" aria-modal="true" aria-label={judul} onClick={onTutup}>
      <div className="notif-lembar__isi" onClick={(e) => e.stopPropagation()}>
        <div className="notif-lembar__kepala">
          <h2>{judul}</h2>
          <button type="button" className="btn btn--link" onClick={onTutup}>
            Tutup
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
