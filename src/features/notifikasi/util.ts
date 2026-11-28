import type { PrioritasPerawatan, StatusPerawatan } from '../../lib/types'
import { formatTanggal } from '../../lib/format'

export const LABEL_STATUS: Record<StatusPerawatan, string> = {
  baru: 'Baru',
  diproses: 'Diproses',
  selesai: 'Selesai',
  ditolak: 'Ditolak',
}

/** Status yang bisa dipilih pemilik. */
export const STATUS_PILIHAN: StatusPerawatan[] = ['baru', 'diproses', 'selesai']

export const LABEL_PRIORITAS: Record<PrioritasPerawatan, string> = {
  rendah: 'Rendah',
  sedang: 'Sedang',
  tinggi: 'Tinggi',
}

export function waktuLengkap(iso: string): string {
  return formatTanggal(iso, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
