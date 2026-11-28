import type { StatusPerawatan, StatusTagihan } from '../../lib/types'

export interface TagihanSaya {
  id: string
  /** YYYY-MM */
  periode: string
  jumlah: number
  dibayar: number
  sisa: number
  /** YYYY-MM-DD */
  jatuhTempo: string
  status: StatusTagihan
  telat: boolean
  /** Hari dari hari ini (WIB) sampai jatuh tempo; negatif bila sudah lewat. */
  hariKeJatuhTempo: number
}

export interface PengumumanRingkas {
  id: string
  judul: string
  isi: string
  /** Timestamp ISO. */
  dibuat: string
}

export interface PerbaikanSaya {
  id: string
  judul: string
  status: StatusPerawatan
  /** Timestamp ISO. */
  dibuat: string
}

export interface DataPortal {
  kampungId: string
  namaPenghuni: string
  namaKos: string
  kodeKamar: string | null
  hargaBulanan: number | null
  /** YYYY-MM-DD, null bila kontrak tanpa tanggal selesai. */
  kontrakSelesai: string | null
  sisaHariKontrak: number | null
  totalSisa: number
  jumlahBelumLunas: number
  /** Tagihan belum lunas dengan jatuh tempo terdekat (yang telat didahulukan). */
  tagihanBerikutnya: TagihanSaya | null
  /** Tiga tagihan terbaru, semua status. */
  riwayat: TagihanSaya[]
  pengumuman: PengumumanRingkas[]
  perbaikan: PerbaikanSaya[]
}
