import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/** false bila env belum diisi (lihat .env.example). */
export const isSupabaseConfigured = Boolean(url && anonKey)

// Placeholder dipakai agar aplikasi tetap bisa dirender tanpa env;
// halaman login menampilkan peringatan bila belum dikonfigurasi.
export const supabase = createClient(
  url || 'http://localhost:54321',
  anonKey || 'placeholder-anon-key',
)
