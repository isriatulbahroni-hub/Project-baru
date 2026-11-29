import { Outlet } from 'react-router-dom'
import { useAuth } from '../../features/auth'
import LogoKos from '../../lib/LogoKos'
import BottomNav from './BottomNav'

export default function AppLayout() {
  const { user, signOut } = useAuth()

  function keluar() {
    // Tombol ada di pojok atas dan mudah terketuk tanpa sengaja, jadi minta konfirmasi dulu.
    if (window.confirm('Keluar dari akun ini?')) void signOut()
  }

  return (
    <div className="shell">
      <header className="topbar">
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
          <LogoKos ukuran={28} />
          Kos Kosan
        </strong>
        <button type="button" className="btn btn--link" onClick={keluar} title={user?.email ?? ''}>
          Keluar
        </button>
      </header>
      <main className="content">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
