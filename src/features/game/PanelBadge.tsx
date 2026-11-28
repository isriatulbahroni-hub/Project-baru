import type { BadgeItem } from './tipe'

/** Halaman badge: yang sudah diraih berwarna, yang belum tampak pudar dengan progresnya. */
export default function PanelBadge({ badge }: { badge: BadgeItem[] }) {
  const diraih = badge.filter((b) => b.diraih).length
  return (
    <div className="gm-kolom">
      <p className="gm-info">
        {diraih} dari {badge.length} badge diraih.
      </p>
      <ul className="gm-badge">
        {badge.map((b) => (
          <li key={b.id} className={b.diraih ? 'gm-kartu gm-badge__item' : 'gm-kartu gm-badge__item is-terkunci'}>
            <span className="gm-badge__ikon" aria-hidden="true">
              {b.ikon}
            </span>
            <strong>{b.nama}</strong>
            <span className="gm-kecil">{b.deskripsi}</span>
            <span className="gm-kecil">
              {b.diraih ? 'Diraih' : `${b.progres} / ${b.target}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
