import { Route, Routes } from 'react-router-dom'
import { LogAuditPage, RuteIzin, TimAksesPage } from '../features/akses'
import { AturUlangPage, LoginPage, ProtectedRoute } from '../features/auth'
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
          <Route element={<RuteIzin />}>
            <Route index element={<BerandaPage />} />
            <Route path="kos" element={<KosPage />} />
            <Route path="tagihan" element={<TagihanPage />} />
            <Route path="notifikasi" element={<NotifikasiPage />} />
            <Route path="tim" element={<TimAksesPage />} />
            <Route path="audit" element={<LogAuditPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
