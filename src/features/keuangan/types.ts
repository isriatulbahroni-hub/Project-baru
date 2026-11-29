export const KATEGORI_PENGELUARAN = [
  'listrik',
  'air',
  'internet',
  'kebersihan',
  'perawatan',
  'gaji',
  'pajak',
  'perlengkapan',
  'lainnya',
] as const
export type KategoriPengeluaran = (typeof KATEGORI_PENGELUARAN)[number]

export const LABEL_KATEGORI: Record<KategoriPengeluaran, string> = {
  listrik: 'Listrik',
  air: 'Air',
  internet: 'Internet',
  kebersihan: 'Kebersihan',
  perawatan: 'Perawatan',
  gaji: 'Gaji',
  pajak: 'Pajak',
  perlengkapan: 'Perlengkapan',
  lainnya: 'Lainnya',
}

export interface Vendor {
  id: string
  nama: string
}

/** Baris view v_pengeluaran. */
export interface Pengeluaran {
  id: string
  kategori: KategoriPengeluaran
  tanggal: string
  jumlah: number
  keterangan: string | null
  bukti_url: string | null
  jatuh_tempo: string | null
  vendor_id: string | null
  dibatalkan: boolean
  dibayar: number
  sisa_hutang: number
  telat: boolean
}

export interface InputPengeluaran {
  kampungId: string
  kategori: KategoriPengeluaran
  tanggal: string
  jumlah: number
  keterangan?: string
  vendorId?: string | null
  /** Diisi bila belum dibayar penuh (hutang vendor). */
  jatuhTempo?: string | null
  /** Nominal yang langsung dibayar saat mencatat (0 = hutang penuh). */
  dibayarSekarang: number
  nota?: File | null
}
