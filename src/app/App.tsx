import { BrowserRouter } from 'react-router-dom'
import { AksesProvider } from '../features/akses'
import { AuthProvider } from '../features/auth'
import AppRoutes from './routes'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AksesProvider>
          <AppRoutes />
        </AksesProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
