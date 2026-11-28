import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'

interface AuthState {
  session: Session | null
  user: User | null
  loading: boolean
  /** true saat pengguna datang dari kode/tautan "lupa kata sandi" dan harus membuat kata sandi baru. */
  pemulihan: boolean
  mulaiPemulihan: () => void
  selesaiPemulihan: () => void
  signOut: () => Promise<void>
}

// Dibaca sekali saat modul dimuat, sebelum klien auth membersihkan hash URL.
const AWAL_PEMULIHAN = typeof window !== 'undefined' && window.location.hash.includes('type=recovery')

const AuthContext = createContext<AuthState | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [pemulihan, setPemulihan] = useState(AWAL_PEMULIHAN)

  useEffect(() => {
    let aktif = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (aktif) setSession(data.session)
      })
      .catch(() => {
        if (aktif) setSession(null)
      })
      .finally(() => {
        if (aktif) setLoading(false)
      })

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setPemulihan(true)
      setSession(s)
      setLoading(false)
    })
    return () => {
      aktif = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      pemulihan,
      mulaiPemulihan: () => setPemulihan(true),
      selesaiPemulihan: () => setPemulihan(false),
      signOut: async () => {
        await supabase.auth.signOut()
      },
    }),
    [session, loading, pemulihan],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>')
  return ctx
}
