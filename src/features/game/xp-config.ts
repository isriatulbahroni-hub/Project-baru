/**
 * Konfigurasi XP dan level Kampung Master.
 * Ini SATU-SATUNYA tempat untuk mengubah aturan permainan: poin, nama aturan, dan kurva level.
 *
 * Setiap aturan ditulis ke tabel `xp_events` oleh `xp-sinkron.ts` dari data nyata
 * (tagihan, perawatan, kamar, kontrak). Kolom `keterangan` selalu berisi teks tetap dari
 * `keteranganXp`, supaya satu kejadian tidak dihitung dua kali (kunci: sumber + ref_id + keterangan).
 */

export type SumberXp =
  | 'bayar_tepat_waktu'
  | 'bayar_telat'
  | 'perbaikan_selesai'
  | 'penghuni_baru'
  | 'kamar_terisi_penuh'

export interface AturanXp {
  /** Nilai kolom `xp_events.sumber`. */
  sumber: SumberXp
  /** Poin XP (bilangan bulat) untuk sekali kejadian. */
  poin: number
  /** Nama singkat, tampil di UI dan jadi isi kolom `keterangan`. */
  label: string
  /** Penjelasan untuk pemilik kos. */
  deskripsi: string
  /** true = diberikan sekali per bulan (ref_id = id kampung, keterangan memuat YYYY-MM). */
  bulanan: boolean
}

export const ATURAN_XP: Record<SumberXp, AturanXp> = {
  bayar_tepat_waktu: {
    sumber: 'bayar_tepat_waktu',
    poin: 20,
    label: 'Bayar tepat waktu',
    deskripsi: 'Tagihan lunas pada atau sebelum jatuh tempo.',
    bulanan: false,
  },
  bayar_telat: {
    sumber: 'bayar_telat',
    poin: 5,
    label: 'Tagihan akhirnya lunas',
    deskripsi: 'Tagihan lunas setelah lewat jatuh tempo.',
    bulanan: false,
  },
  perbaikan_selesai: {
    sumber: 'perbaikan_selesai',
    poin: 15,
    label: 'Perbaikan selesai',
    deskripsi: 'Laporan perbaikan ditandai selesai.',
    bulanan: false,
  },
  penghuni_baru: {
    sumber: 'penghuni_baru',
    poin: 10,
    label: 'Kontrak baru aktif',
    deskripsi: 'Ada penghuni dengan kontrak sewa yang aktif.',
    bulanan: false,
  },
  kamar_terisi_penuh: {
    sumber: 'kamar_terisi_penuh',
    poin: 50,
    label: 'Kamar terisi penuh',
    deskripsi: 'Semua kamar (selain yang sedang perawatan) terisi. Sekali per bulan.',
    bulanan: true,
  },
}

export const DAFTAR_ATURAN: AturanXp[] = Object.values(ATURAN_XP)

/**
 * Teks `keterangan` yang tetap untuk sebuah aturan.
 * Aturan bulanan menambahkan bulan (YYYY-MM) agar tiap bulan dihitung sendiri.
 */
export function keteranganXp(aturan: AturanXp, bulan?: string): string {
  return aturan.bulanan && bulan ? `${aturan.label} · ${bulan}` : aturan.label
}

/**
 * Kurva level: XP minimal untuk mencapai level n = xpPerTingkat * (n - 1) * n.
 * Dengan 50: Level 2 = 100 XP, Level 3 = 300, Level 4 = 600, Level 5 = 1.000, dst.
 */
export const KONFIG_LEVEL = {
  xpPerTingkat: 50,
  /** Gelar kos menurut level; dipakai gelar dengan `mulaiLevel` terbesar yang tidak melebihi level kos. */
  gelar: [
    { mulaiLevel: 1, nama: 'Kos Baru Buka' },
    { mulaiLevel: 3, nama: 'Kos Berkembang' },
    { mulaiLevel: 5, nama: 'Kos Idaman' },
    { mulaiLevel: 8, nama: 'Kos Juara' },
    { mulaiLevel: 12, nama: 'Kos Sultan' },
  ],
} as const
