import { formatTanggal } from './format'

const ZONA = 'Asia/Jakarta'
const MS_PER_HARI = 86_400_000

/** Tanggal (YYYY-MM-DD) di zona WIB dari waktu apa pun. */
export function tanggalWIB(waktu: Date | string = new Date()): string {
  const d = typeof waktu === 'string' ? new Date(waktu) : waktu
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

/** Geser bulan YYYY-MM sebanyak n bulan (boleh negatif). */
export function geserBulan(bulan: string, n: number): string {
  const tahun = Number(bulan.slice(0, 4))
  const bln = Number(bulan.slice(5, 7))
  const d = new Date(Date.UTC(tahun, bln - 1 + n, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/** Awal bulan (00:00 WIB) sebagai ISO UTC, untuk filter timestamptz. */
export function awalBulanIso(bulan: string): string {
  return new Date(`${bulan}-01T00:00:00+07:00`).toISOString()
}

/** Selisih hari antara dua tanggal murni (YYYY-MM-DD): positif bila `ke` setelah `dari`. */
export function selisihHari(dari: string, ke: string): number {
  return Math.round((new Date(`${ke}T00:00:00Z`).getTime() - new Date(`${dari}T00:00:00Z`).getTime()) / MS_PER_HARI)
}

/** Tambah n hari pada tanggal murni (YYYY-MM-DD). */
export function tambahHari(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** "Nov" dari YYYY-MM. */
export function labelBulanPendek(bulan: string): string {
  return formatTanggal(`${bulan}-01T00:00:00Z`, { month: 'short', timeZone: 'UTC' })
}

/** "November 2026" dari YYYY-MM. */
export function namaBulan(bulan: string): string {
  return formatTanggal(`${bulan}-01T00:00:00Z`, { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

/** "28 Nov 2026" dari tanggal murni (YYYY-MM-DD). */
export function tglPendek(tanggal: string): string {
  return formatTanggal(`${tanggal}T00:00:00Z`, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** "28 Nov 2026" dari timestamptz, ditampilkan di WIB. */
export function tglDariWaktu(waktu: string): string {
  return formatTanggal(waktu, { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA })
}
