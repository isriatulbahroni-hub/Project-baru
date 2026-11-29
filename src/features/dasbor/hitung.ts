import { geserBulan } from './tanggal'
import type { PrediksiBulanDepan, TitikTren } from './tipe'

/** Persentase bulat 0-100; 0 bila total kosong. */
export function persen(bagian: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((bagian / total) * 100)))
}

/** Nominal singkat untuk label grafik: 1.250.000 -> "1,3 jt", 85.000 -> "85 rb". */
export function formatSingkat(nilai: number): string {
  if (nilai >= 1_000_000) {
    const juta = Math.round(nilai / 100_000) / 10
    return `${String(juta).replace('.', ',')} jt`
  }
  if (nilai >= 1_000) return `${Math.round(nilai / 1_000)} rb`
  return String(nilai)
}

const JUMLAH_BULAN_RATA = 3
const MINIMAL_BULAN_DATA = 2

/**
 * Prediksi pemasukan bulan depan = rata-rata bergerak sederhana dari maksimal 3 bulan LENGKAP terakhir
 * (bulan berjalan tidak dipakai karena belum selesai). Bulan kosong sebelum pembayaran pertama dibuang.
 * Null bila data kurang dari 2 bulan: lebih baik jujur daripada menebak.
 */
export function prediksiBulanDepan(tren: TitikTren[], bulanBerjalan: string): PrediksiBulanDepan | null {
  const lengkap = tren.filter((t) => t.bulan < bulanBerjalan)
  const awal = lengkap.findIndex((t) => t.jumlah > 0)
  if (awal < 0) return null
  const dipakai = lengkap.slice(awal).slice(-JUMLAH_BULAN_RATA)
  if (dipakai.length < MINIMAL_BULAN_DATA) return null
  const total = dipakai.reduce((jumlah, t) => jumlah + t.jumlah, 0)
  return { nilai: Math.round(total / dipakai.length), bulanDipakai: dipakai.map((t) => t.bulan) }
}

/** Bulan setelah `bulan` (YYYY-MM). */
export function bulanDepan(bulan: string): string {
  return geserBulan(bulan, 1)
}
