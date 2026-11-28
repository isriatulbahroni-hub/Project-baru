import type { TagihanDasar } from './types'

export interface InfoStatus {
  label: string
  kelas: 'lunas' | 'telat' | 'sebagian' | 'belum'
}

/** Label dan warna lencana status. "Telat" dihitung dari view (jatuh tempo lewat, belum lunas). */
export function infoStatus(t: Pick<TagihanDasar, 'status' | 'telat'>): InfoStatus {
  if (t.status === 'lunas') return { label: 'Lunas', kelas: 'lunas' }
  if (t.telat) return { label: 'Telat', kelas: 'telat' }
  if (t.status === 'sebagian') return { label: 'Dicicil', kelas: 'sebagian' }
  return { label: 'Belum bayar', kelas: 'belum' }
}
