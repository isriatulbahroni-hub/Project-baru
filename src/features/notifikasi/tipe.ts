import type { MaintenanceRequest } from '../../lib/types'

export type PeranNotifikasi = 'pemilik' | 'penghuni'

/** Siapa pengguna ini dan kampung mana yang ia kelola / tinggali. */
export interface KonteksNotifikasi {
  peran: PeranNotifikasi
  kampungId: string
  namaKampung: string
  /** Hanya terisi untuk penghuni. */
  tenantId: string | null
  roomId: string | null
}

/** Satu tagihan belum lunas milik seorang penghuni. */
export interface TagihanPenghuni {
  invoiceId: string
  tenantId: string
  namaPenghuni: string
  kodeKamar: string | null
  periode: string
  jumlah: number
  sisa: number
  jatuhTempo: string
  telat: boolean
}

export interface PenghuniPengingat {
  tenantId: string
  nama: string
  noHp: string | null
  kodeKamar: string | null
  tagihan: TagihanPenghuni[]
}

// ---- Pengiriman pengingat (abstraksi kanal) ----

export interface PesanPengingat {
  tenantId: string
  invoiceId: string | null
  /** Nomor mentah dari data penghuni; pengirim yang menormalkannya. */
  noHp: string | null
  teks: string
}

export interface HasilKirim {
  ok: boolean
  /** Pesan galat berbahasa Indonesia bila `ok` false. */
  pesan?: string
}

/**
 * Kanal pengiriman pengingat. Implementasi saat ini membuka tautan wa.me (gratis).
 * Untuk beralih ke WhatsApp API, cukup buat implementasi baru dan ganti `ambilPengirim()`.
 */
export interface PengirimPengingat {
  /** Dicatat di riwayat, mis. 'wa_me'. */
  readonly kanal: string
  kirim(pesan: PesanPengingat): Promise<HasilKirim>
}

export interface CatatanPengingat {
  id: string
  tenantId: string
  invoiceId: string | null
  kanal: string
  pesan: string
  createdAt: string
}

export interface LaporanPerbaikan extends MaintenanceRequest {
  namaPenghuni: string
  kodeKamar: string | null
}
