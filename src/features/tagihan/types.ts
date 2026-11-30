import type { MetodeBayar, Payment, StatusTagihan } from '../../lib/types'

export type FilterTagihan = 'semua' | 'belum' | 'telat' | 'lunas'

/** Metode yang bisa dicatat manual oleh pemilik: tunai, transfer bank, QRIS. */
export type MetodeManual = Extract<MetodeBayar, 'tunai' | 'transfer' | 'qris'>

/** Data tagihan minimal (dari view v_tagihan). Nominal dalam rupiah bulat. */
export interface TagihanDasar {
  id: string
  kampungId: string
  tenantId: string
  /** Tanggal 1 bulan tagihan, format YYYY-MM-DD. */
  periode: string
  jumlah: number
  dibayar: number
  sisa: number
  /** YYYY-MM-DD */
  jatuhTempo: string
  status: StatusTagihan
  telat: boolean
}

export interface TagihanItem extends TagihanDasar {
  namaPenghuni: string
  kodeKamar: string | null
}

/**
 * Baris payments + kolom bukti_url. Kolom itu belum ada di src/lib/types.ts
 * sampai migrasi usulan (sql/usulan_bukti_bayar.sql) dipasang Claude 2.
 */
export type PembayaranItem = Payment & { bukti_url?: string | null }

export interface KampungAktif {
  id: string
  nama: string
  /** true bila pengguna boleh mencatat pembayaran dan memproses bukti (pemilik, pengelola, staf). */
  pemilik: boolean
  /** true bila pengguna bekerja di kos ini (bukan sebagai penghuni): melihat daftar, laporan, dan antrian bukti. */
  kelola: boolean
  /** true bila boleh membaca keuangan (pemilik, pengelola, auditor). Staf tidak. */
  bolehKeuangan: boolean
  /** true bila boleh mengubah info pembayaran dan keuangan (pemilik, pengelola). */
  bolehKelolaKeuangan: boolean
}

export interface InputPembayaran {
  kampungId: string
  tagihanId: string
  jumlah: number
  metode: MetodeManual
  /** YYYY-MM-DD (tanggal WIB) */
  tanggal: string
  catatan?: string
  bukti?: File | null
}

export interface LaporanBulanan {
  /** YYYY-MM */
  bulan: string
  /** Total uang masuk pada bulan ini (berdasarkan tanggal bayar). */
  pemasukan: number
  pemasukanTunai: number
  pemasukanTransfer: number
  pemasukanQris: number
  pemasukanLain: number
  jumlahPembayaran: number
  /** Tagihan dengan periode bulan ini. */
  jumlahTagihan: number
  totalDitagih: number
  terkumpul: number
  /** Sisa tagihan periode ini yang sudah lewat jatuh tempo. */
  tunggakanPeriode: number
  /** Sisa semua tagihan yang sudah lewat jatuh tempo (semua periode, per hari ini). */
  tunggakanTotal: number
  /** Tagihan periode ini yang sudah lunas atau sudah telat (dasar penilaian disiplin). */
  dinilai: number
  /** Dari yang dinilai: lunas pada atau sebelum jatuh tempo. */
  tepatWaktu: number
  /** 0-100, null bila belum ada tagihan yang bisa dinilai. */
  disiplinPersen: number | null
}
