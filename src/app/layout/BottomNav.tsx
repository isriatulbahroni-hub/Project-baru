import { NavLink } from 'react-router-dom'
import { useAkses } from '../../features/akses'
import Ikon from '../../lib/Ikon'

/** Menu bawah mengikuti mode (pengelola/penghuni) dan peran di kos aktif. */
export default function BottomNav() {
  const { menu } = useAkses()
  return (
    <nav className="bottom-nav" aria-label="Navigasi utama">
      {menu.map((m) => (
        <NavLink
          key={m.to}
          to={m.to}
          end={m.end}
          className={({ isActive }) => 'bottom-nav__item' + (isActive ? ' is-active' : '')}
        >
          <Ikon nama={m.ikon} ukuran={24} />
          <span>{m.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
