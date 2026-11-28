import type { StatusKamar } from '../../lib/types'
import { geserBulan, labelBulanPendek, tanggalWIB } from './tanggal'
import type { RingkasanKamar, TitikTren } from './tipe'

/** Persentase bulat 0-100; 0 bila total kosong. */
export function persen(bagian: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((bagian / total) * 100)))
}

/** Ringkasan kamar dari daftar status. Okupansi dihitung dari kamar di luar perawatan. */
export function ringkasKamar(status: StatusKamar[]): RingkasanKamar {
  const terisi = status.filter((s) => s === 'terisi').length
  const kosong = status.filter((s) => s === 'kosong').length
  const perawatan = status.filter((s) => s === 'perawatan').length
  return {
    total: status.length,
    terisi,
    kosong,
    perawatan,
    okupansiPersen: persen(terisi, terisi + kosong),
  }
}

/** Jumlahkan pembayaran per bulan WIB untuk `n` bulan yang berakhir di `bulanAkhir` (YYYY-MM). */
export function susunTren(
  pembayaran: { jumlah: number; dibayar_pada: string }[],
  bulanAkhir: string,
  n = 6,
): TitikTren[] {
  const daftarBulan: string[] = []
  for (let i = n - 1; i >= 0; i--) daftarBulan.push(geserBulan(bulanAkhir, -i))

  const total = new Map<string, number>(daftarBulan.map((b) => [b, 0]))
  for (const p of pembayaran) {
    const bulan = tanggalWIB(p.dibayar_pada).slice(0, 7)
    const sebelumnya = total.get(bulan)
    if (sebelumnya !== undefined) total.set(bulan, sebelumnya + p.jumlah)
  }
  return daftarBulan.map((bulan) => ({ bulan, label: labelBulanPendek(bulan), jumlah: total.get(bulan) ?? 0 }))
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
