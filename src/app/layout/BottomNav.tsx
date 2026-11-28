import { NavLink } from 'react-router-dom'

const menu = [
  { to: '/', label: 'Beranda', ikon: '🏠', end: true },
  { to: '/kos', label: 'Kos', ikon: '🛏️', end: false },
  { to: '/tagihan', label: 'Tagihan', ikon: '🧾', end: false },
  { to: '/notifikasi', label: 'Notifikasi', ikon: '🔔', end: false },
  { to: '/game', label: 'Game', ikon: '🎮', end: false },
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
          <span aria-hidden="true">{m.ikon}</span>
          <span>{m.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
