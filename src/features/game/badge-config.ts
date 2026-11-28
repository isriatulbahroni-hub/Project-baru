/** Konfigurasi badge. Badge dihitung dari data nyata setiap kali dibuka (tidak disimpan di database). */

export interface StatistikBadge {
  /** Tagihan lunas (apa pun ketepatannya). */
  lunas: number
  tepatWaktu: number
  perbaikanSelesai: number
  level: number
  penghuniAktif: number
  /** Semua kamar aktif terisi sekarang, atau pernah tercatat penuh. */
  kosPenuh: boolean
  /** Jumlah tagihan telat saat ini. */
  tunggakan: number
}

export interface DefinisiBadge {
  id: string
  nama: string
  deskripsi: string
  ikon: string
  /** Nilai `ukur` yang harus dicapai. */
  target: number
  ukur: (s: StatistikBadge) => number
}

export const DAFTAR_BADGE: DefinisiBadge[] = [
  {
    id: 'penagih-pertama',
    nama: 'Penagih Pertama',
    deskripsi: 'Satu tagihan sudah lunas.',
    ikon: '\u{1F9FE}',
    target: 1,
    ukur: (s) => s.lunas,
  },
  {
    id: 'raja-tepat-waktu',
    nama: 'Raja Tepat Waktu',
    deskripsi: '10 tagihan lunas tepat waktu.',
    ikon: '\u23F0',
    target: 10,
    ukur: (s) => s.tepatWaktu,
  },
  {
    id: 'tukang-handal',
    nama: 'Juragan Sigap',
    deskripsi: '5 laporan perbaikan selesai.',
    ikon: '\u{1F527}',
    target: 5,
    ukur: (s) => s.perbaikanSelesai,
  },
  {
    id: 'kos-penuh',
    nama: 'Kos Penuh Sesak',
    deskripsi: 'Semua kamar aktif terisi.',
    ikon: '\u{1F3E0}',
    target: 1,
    ukur: (s) => (s.kosPenuh ? 1 : 0),
  },
  {
    id: 'bebas-tunggakan',
    nama: 'Bebas Tunggakan',
    deskripsi: 'Ada tagihan lunas dan tidak ada yang telat.',
    ikon: '\u2728',
    target: 1,
    ukur: (s) => (s.lunas > 0 && s.tunggakan === 0 ? 1 : 0),
  },
  {
    id: 'kampung-ramai',
    nama: 'Kampung Ramai',
    deskripsi: '10 penghuni aktif.',
    ikon: '\u{1F465}',
    target: 10,
    ukur: (s) => s.penghuniAktif,
  },
  {
    id: 'kos-idaman',
    nama: 'Kos Idaman',
    deskripsi: 'Kos mencapai Level 5.',
    ikon: '\u2B50',
    target: 5,
    ukur: (s) => s.level,
  },
]
