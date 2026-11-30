/**
 * Peran dan izin per kampung. Tabel IZIN HARUS sama dengan private.punya_akses di database
 * (supabase/migrations/20261205090000_fondasi_akses_audit.sql, aksi 'anggota' dari 20261205100000).
 * Di sisi aplikasi ini hanya untuk menampilkan/menyembunyikan menu; yang menegakkan akses tetap RLS.
 *
 * Berkas ini sengaja tidak mengimpor modul lain agar bisa dites langsung dengan `node --test`.
 */

export const PERAN_KAMPUNG = ['pemilik', 'pengelola', 'staf', 'teknisi', 'auditor'] as const
export type PeranKampung = (typeof PERAN_KAMPUNG)[number]

export type AksiAkses = 'anggota' | 'tim' | 'audit' | 'keuangan' | 'baca_keuangan' | 'operasional' | 'baca'

/** 'kelola' = bekerja sebagai pengelola/staf/auditor/teknisi; 'penghuni' = melihat kos sebagai penghuni. */
export type ModeTampilan = 'kelola' | 'penghuni'

export const LABEL_PERAN: Record<PeranKampung, string> = {
  pemilik: 'Pemilik',
  pengelola: 'Pengelola',
  staf: 'Staf',
  teknisi: 'Teknisi',
  auditor: 'Auditor',
}

export const DESKRIPSI_PERAN: Record<PeranKampung, string> = {
  pemilik: 'Semua akses, termasuk mengatur tim dan membaca log audit.',
  pengelola: 'Semua data operasional dan keuangan. Tidak bisa mengatur tim.',
  staf: 'Penghuni, kamar, tagihan, dan pembayaran. Tidak melihat pengeluaran dan laporan keuangan.',
  teknisi: 'Hanya tiket perawatan yang ditugaskan kepadanya.',
  auditor: 'Hanya membaca data keuangan dan log audit. Tidak bisa mengubah apa pun.',
}

export const IZIN: Record<PeranKampung, readonly AksiAkses[]> = {
  pemilik: ['anggota', 'tim', 'audit', 'keuangan', 'baca_keuangan', 'operasional', 'baca'],
  pengelola: ['anggota', 'keuangan', 'baca_keuangan', 'operasional', 'baca'],
  staf: ['anggota', 'operasional', 'baca'],
  teknisi: ['anggota'],
  auditor: ['anggota', 'audit', 'baca_keuangan', 'baca'],
}

export function boleh(peran: PeranKampung | null | undefined, aksi: AksiAkses): boolean {
  return peran ? IZIN[peran].includes(aksi) : false
}

export function adalahPeranKampung(nilai: unknown): nilai is PeranKampung {
  return typeof nilai === 'string' && (PERAN_KAMPUNG as readonly string[]).includes(nilai)
}

export type NamaIkonMenu = 'beranda' | 'kos' | 'tagihan' | 'notifikasi' | 'tim' | 'audit'

export interface ItemMenu {
  to: string
  label: string
  ikon: NamaIkonMenu
  end: boolean
}

const BERANDA: ItemMenu = { to: '/', label: 'Beranda', ikon: 'beranda', end: true }
const KOS: ItemMenu = { to: '/kos', label: 'Kos', ikon: 'kos', end: false }
const TAGIHAN: ItemMenu = { to: '/tagihan', label: 'Tagihan', ikon: 'tagihan', end: false }
const NOTIFIKASI: ItemMenu = { to: '/notifikasi', label: 'Notifikasi', ikon: 'notifikasi', end: false }
const TIM: ItemMenu = { to: '/tim', label: 'Tim', ikon: 'tim', end: false }
const AUDIT: ItemMenu = { to: '/audit', label: 'Audit', ikon: 'audit', end: false }

/** Menu bawah menurut mode dan peran. Maksimal lima item agar muat di layar HP. */
export function menuUntuk(peran: PeranKampung | null, mode: ModeTampilan): ItemMenu[] {
  if (mode === 'penghuni') return [BERANDA, TAGIHAN, NOTIFIKASI]
  switch (peran) {
    case 'pemilik':
      return [BERANDA, KOS, TAGIHAN, NOTIFIKASI, TIM]
    case 'pengelola':
    case 'staf':
      return [BERANDA, KOS, TAGIHAN, NOTIFIKASI]
    case 'auditor':
      return [BERANDA, KOS, TAGIHAN, AUDIT]
    case 'teknisi':
      return [BERANDA]
    default:
      // Belum punya kos: hanya Beranda dan Kos (untuk membuat kos pertama).
      return [BERANDA, KOS]
  }
}

/** Boleh tidaknya membuka sebuah rute (awalan path) pada mode dan peran tertentu. */
export function bolehBukaRute(path: string, peran: PeranKampung | null, mode: ModeTampilan): boolean {
  const awal = '/' + (path.split('/')[1] ?? '')
  if (awal === '/' || awal === '/notifikasi' || awal === '/tagihan') {
    if (mode === 'penghuni') return true
    return awal === '/' ? true : boleh(peran, 'baca')
  }
  // peran === null pada mode kelola berarti belum punya kos: hanya halaman Kos (buat kos) yang dibuka.
  if (mode === 'penghuni') return false
  if (awal === '/kos') return peran === null || boleh(peran, 'baca')
  if (awal === '/tim') return boleh(peran, 'tim')
  if (awal === '/audit') return boleh(peran, 'audit')
  return true
}

/**
 * Mode awal: pakai pilihan tersimpan bila masih masuk akal, kalau tidak pilih yang tersedia.
 * Pengguna yang punya keanggotaan tetapi bukan penghuni selalu 'kelola'; yang penghuni saja selalu 'penghuni'.
 */
export function tentukanMode(
  tersimpan: string | null,
  punyaKeanggotaan: boolean,
  adalahPenghuni: boolean,
): ModeTampilan {
  if (punyaKeanggotaan && !adalahPenghuni) return 'kelola'
  // Akun baru tanpa kos dan bukan penghuni: mode kelola agar bisa membuat kos pertamanya (onboarding).
  if (!punyaKeanggotaan) return adalahPenghuni ? 'penghuni' : 'kelola'
  return tersimpan === 'penghuni' ? 'penghuni' : 'kelola'
}

/** Peran untuk dasbor lama (pengelola | staf | auditor). Teknisi dan peran tak dikenal jatuh ke yang paling terbatas. */
export function peranDasborDari(peran: PeranKampung | null): 'pengelola' | 'staf' | 'auditor' {
  if (peran === 'pemilik' || peran === 'pengelola') return 'pengelola'
  if (peran === 'auditor') return 'auditor'
  return 'staf'
}
