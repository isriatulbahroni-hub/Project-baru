import type { Lease, Room, Tenant } from '../../lib/types'

/** Data kos yang dimuat sekaligus untuk satu kampung bertipe kos. */
export interface KosData {
  kamar: Room[]
  penghuni: Tenant[]
  /** Diurutkan dari yang terbaru. */
  kontrak: Lease[]
}

/** Panel (bottom sheet) yang sedang terbuka. Menyimpan id, bukan objek, agar selalu segar setelah muat ulang. */
export type SheetState =
  | { jenis: 'detailKamar'; roomId: string }
  | { jenis: 'formKamar'; roomId?: string }
  | { jenis: 'detailPenghuni'; tenantId: string }
  | { jenis: 'formPenghuni'; tenantId?: string }
  | { jenis: 'checkIn'; roomId?: string; tenantId?: string }
  | { jenis: 'checkOut'; leaseId: string }
  | { jenis: 'kontrak'; leaseId: string }

/** Isian form kontrak (semua string karena berasal dari input). */
export interface NilaiKontrak {
  roomId: string
  tanggalMulai: string
  tanggalSelesai: string
  harga: string
  deposit: string
}

/** Hasil validasi NilaiKontrak. */
export interface KontrakTerurai {
  roomId: string
  tanggalMulai: string
  tanggalSelesai: string | null
  hargaBulanan: number
  deposit: number
}
