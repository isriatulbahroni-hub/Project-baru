import type { StatusKamar } from '../../lib/types'

/** Kamar yang ditampilkan sebagai jendela di bangunan kos. */
export type KamarDunia = {
  id: string
  kode: string
  lantai: number
  status: StatusKamar
}

/** Data nyata dari Supabase yang masuk ke dunia 3D. */
export type DataKos = {
  namaKampung: string | null
  kamar: KamarDunia[]
}
