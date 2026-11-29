import { supabase } from '../../lib/supabase'
import type { IzinDasbor, PeranDasbor } from './tipe'

/** Izin per peran: pengelola penuh, staf hanya operasional (tanpa angka keuangan), auditor hanya baca. */
export const IZIN_PERAN: Record<PeranDasbor, IzinDasbor> = {
  pengelola: { tindakan: true, keuangan: true },
  staf: { tindakan: true, keuangan: false },
  auditor: { tindakan: false, keuangan: true },
}

const URUTAN_LONGGAR: { peran: PeranDasbor; nama: string[] }[] = [
  { peran: 'pengelola', nama: ['pemilik', 'pengelola'] },
  { peran: 'staf', nama: ['staf'] },
  { peran: 'auditor', nama: ['auditor'] },
]

/**
 * Peran pengguna di satu properti lewat public.punya_akses (Claude 1).
 * Selama fungsi itu belum ada di database, pengguna dianggap pengelola karena daftar properti
 * dasbor hanya berisi kos miliknya. Bila fungsinya ada tetapi tidak ada peran yang cocok: auditor (hanya baca).
 */
async function peranDi(kampungId: string): Promise<PeranDasbor> {
  for (const { peran, nama } of URUTAN_LONGGAR) {
    const { data, error } = await supabase.rpc('punya_akses', { p_kampung: kampungId, p_peran: nama })
    if (error) return 'pengelola'
    if (data === true) return peran
  }
  return 'auditor'
}

/** Peran paling terbatas di antara semua properti yang dipilih. */
export async function peranGabungan(kampungIds: string[]): Promise<PeranDasbor> {
  const daftar = await Promise.all(kampungIds.map(peranDi))
  if (daftar.includes('auditor')) return 'auditor'
  if (daftar.includes('staf')) return 'staf'
  return 'pengelola'
}
