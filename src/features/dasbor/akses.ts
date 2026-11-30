import { supabase } from '../../lib/supabase'
import { adalahPeranKampung, peranDasborDari } from '../akses'
import type { IzinDasbor, PeranDasbor } from './tipe'

/** Izin per peran: pengelola penuh, staf hanya operasional (tanpa angka keuangan), auditor hanya baca. */
export const IZIN_PERAN: Record<PeranDasbor, IzinDasbor> = {
  pengelola: { tindakan: true, keuangan: true },
  staf: { tindakan: true, keuangan: false },
  auditor: { tindakan: false, keuangan: true },
}

/**
 * Peran pengguna di satu properti lewat public.peran_saya (membaca kampung_members di bawah RLS).
 * Bila gagal dibaca atau tidak ada peran, jatuh ke staf: tidak melihat angka keuangan.
 */
async function peranDi(kampungId: string): Promise<PeranDasbor> {
  const { data, error } = await supabase.rpc('peran_saya', { p_kampung: kampungId })
  if (error || !adalahPeranKampung(data)) return 'staf'
  return peranDasborDari(data)
}

/**
 * Peran paling terbatas di antara semua properti yang dipilih. Staf didahulukan atas auditor supaya
 * angka keuangan tidak muncul di tampilan gabungan bila di salah satu properti ia tidak boleh melihatnya.
 */
export async function peranGabungan(kampungIds: string[]): Promise<PeranDasbor> {
  const daftar = await Promise.all(kampungIds.map(peranDi))
  if (daftar.includes('staf')) return 'staf'
  if (daftar.includes('auditor')) return 'auditor'
  return 'pengelola'
}
