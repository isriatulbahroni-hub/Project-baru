import { Route, Routes } from 'react-router-dom'
import { AturUlangPage, LoginPage, ProtectedRoute } from '../features/auth'
import AppLayout from './layout/AppLayout'
import { BerandaPage, GamePage, KosPage, NotFoundPage, NotifikasiPage, TagihanPage } from './pages'

/**
 * Halaman fitur saat ini placeholder di src/app/pages.
 * Pemilik fitur (Claude 3-6) mengganti elemen route ke komponen di folder fiturnya.
 */
export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/atur-ulang" element={<AturUlangPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<BerandaPage />} />
          <Route path="kos" element={<KosPage />} />
          <Route path="tagihan" element={<TagihanPage />} />
          <Route path="notifikasi" element={<NotifikasiPage />} />
          <Route path="game" element={<GamePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
