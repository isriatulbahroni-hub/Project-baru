import { Route, Routes } from 'react-router-dom'
import { AturUlangPage, LoginPage, ProtectedRoute } from '../features/auth'
import { DuniaPage } from '../features/dunia'
import { GamePage } from '../features/game'
import { KosPage } from '../features/kos'
import { NotifikasiPage } from '../features/notifikasi'
import { TagihanPage } from '../features/tagihan'
import AppLayout from './layout/AppLayout'
import { BerandaPage, NotFoundPage } from './pages'

/** Rute aplikasi. Halaman tiap fitur diimpor dari pintu masuk publik (index.ts) foldernya. */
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
          <Route path="dunia" element={<DuniaPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
