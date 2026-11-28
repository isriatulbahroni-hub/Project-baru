import { formatTanggal } from '../../lib/format'

const ZONA = 'Asia/Jakarta'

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

/** Bulan berjalan di WIB, format YYYY-MM. */
export function bulanIniWIB(): string {
  return tanggalWIB().slice(0, 7)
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

/** Tanggal WIB (YYYY-MM-DD) jadi timestamptz ISO pada tengah hari WIB, supaya tanggal tidak bergeser. */
export function tanggalKeIso(tanggal: string): string {
  return new Date(`${tanggal}T12:00:00+07:00`).toISOString()
}

/** "28 Nov 2026" dari tanggal murni (YYYY-MM-DD). */
export function tglPendek(tanggal: string): string {
  return formatTanggal(tanggal, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** "28 Nov 2026" dari timestamptz, ditampilkan di WIB. */
export function tglDariWaktu(waktu: string): string {
  return formatTanggal(waktu, { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONA })
}

/** "November 2026" dari YYYY-MM. */
export function namaBulan(bulan: string): string {
  return formatTanggal(`${bulan}-01`, { month: 'long', year: 'numeric', timeZone: 'UTC' })
}
