import type {
  StatusKamar,
  StatusKontrak,
  StatusPenghuni,
  StatusPerawatan,
  StatusTagihan,
  XpEvent,
} from '../../lib/types'
import type { InfoLevel } from './level'

/** Kos aktif pengguna. `pemilik` = pengguna adalah pemilik kampung (hanya pemilik yang menulis XP). */
export interface KampungGame {
  id: string
  nama: string
  ownerId: string
  pemilik: boolean
}

/** Tagihan dari view v_tagihan (hanya dibaca). */
export interface TagihanGame {
  id: string
  tenantId: string
  /** YYYY-MM-DD (tanggal 1). */
  periode: string
  jumlah: number
  /** YYYY-MM-DD */
  jatuhTempo: string
  status: StatusTagihan
  telat: boolean
}

export interface PembayaranGame {
  invoiceId: string
  jumlah: number
  /** timestamptz ISO */
  dibayarPada: string
}

export interface PenghuniGame {
  id: string
  nama: string
  status: StatusPenghuni
  roomId: string | null
}

export interface KamarGame {
  id: string
  kode: string
  status: StatusKamar
}

export interface PerawatanGame {
  id: string
  judul: string
  status: StatusPerawatan
  selesaiPada: string | null
}

export interface KontrakGame {
  id: string
  status: StatusKontrak
}

export type EventXp = Pick<XpEvent, 'id' | 'sumber' | 'poin' | 'keterangan' | 'ref_id' | 'created_at'>

/** Semua data nyata yang dibaca lapisan game. */
export interface DataGame {
  kampung: KampungGame
  kamar: KamarGame[]
  penghuni: PenghuniGame[]
  kontrak: KontrakGame[]
  tagihan: TagihanGame[]
  pembayaran: PembayaranGame[]
  perawatan: PerawatanGame[]
  xp: EventXp[]
}

export type Suasana = 'senang' | 'netral' | 'murung'

export interface KarakterItem {
  penghuniId: string
  nama: string
  kodeKamar: string | null
  suasana: Suasana
  /** Alasan singkat, mis. "2 tagihan telat". */
  alasan: string
}

export interface Quest {
  id: string
  jenis: 'harian' | 'mingguan'
  judul: string
  deskripsi: string
  progres: number
  target: number
  selesai: boolean
}

export interface BadgeItem {
  id: string
  nama: string
  deskripsi: string
  ikon: string
  diraih: boolean
  progres: number
  target: number
}

export interface RingkasanGame {
  totalXp: number
  level: InfoLevel
  karakter: KarakterItem[]
  quest: Quest[]
  badge: BadgeItem[]
  /** Kejadian XP terbaru (urut dari yang terbaru). */
  riwayat: EventXp[]
}
