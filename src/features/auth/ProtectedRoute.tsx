import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

/** Route terlindungi: arahkan ke /login bila belum masuk. */
export default function ProtectedRoute() {
  const { user, loading, pemulihan } = useAuth()
  const location = useLocation()

  if (loading) return <div className="layar-tengah">Memuat…</div>
  if (pemulihan && user) return <Navigate to="/atur-ulang" replace />
  if (!user) return <Navigate to="/login" replace state={{ dari: location.pathname }} />
  return <Outlet />
}
