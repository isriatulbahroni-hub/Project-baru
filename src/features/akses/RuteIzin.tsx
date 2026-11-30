import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAkses } from './AksesContext'
import { bolehBukaRute } from './izin'

/** Menutup rute yang tidak boleh dibuka oleh peran/mode saat ini. RLS tetap penegak utama; ini hanya merapikan tampilan. */
export default function RuteIzin() {
  const { loading, peran, mode } = useAkses()
  const { pathname } = useLocation()
  if (loading) return <p className="akses-info">Memuat…</p>
  if (!bolehBukaRute(pathname, peran, mode)) return <Navigate to="/" replace />
  return <Outlet />
}
