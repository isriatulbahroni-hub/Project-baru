import { Outlet } from 'react-router-dom'
import { PemilihAkses, useAkses } from '../../features/akses'
import { useAuth } from '../../features/auth'
import LogoKos from '../../lib/LogoKos'
import BottomNav from './BottomNav'

export default function AppLayout() {
  const { user, signOut } = useAuth()
  const { kampungAktif, mode } = useAkses()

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
      <PemilihAkses />
      {/* key: berganti kos atau mode memuat ulang halaman yang sedang dibuka. */}
      <main className="content" key={`${mode}:${kampungAktif?.kampungId ?? ''}`}>
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
