import { NavLink } from 'react-router-dom'
import Ikon, { type NamaIkon } from '../../lib/Ikon'

const menu: { to: string; label: string; ikon: NamaIkon; end: boolean }[] = [
  { to: '/', label: 'Beranda', ikon: 'beranda', end: true },
  { to: '/kos', label: 'Kos', ikon: 'kos', end: false },
  { to: '/tagihan', label: 'Tagihan', ikon: 'tagihan', end: false },
  { to: '/notifikasi', label: 'Notifikasi', ikon: 'notifikasi', end: false },
]

export default function BottomNav() {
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
