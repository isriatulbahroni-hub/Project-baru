import { Outlet } from 'react-router-dom'
import { useAuth } from '../../features/auth'
import BottomNav from './BottomNav'

export default function AppLayout() {
  const { user, signOut } = useAuth()
  return (
    <div className="shell">
      <header className="topbar">
        <strong>Kampung Master</strong>
        <button type="button" className="btn btn--link" onClick={() => void signOut()} title={user?.email ?? ''}>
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
