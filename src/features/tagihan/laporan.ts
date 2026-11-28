import type { MetodeBayar } from '../../lib/types'
import { tanggalWIB } from './tanggal'
import type { LaporanBulanan, TagihanDasar } from './types'

export interface DataLaporan {
  /** YYYY-MM */
  bulan: string
  /** Tagihan dengan periode = bulan laporan (tanpa yang dibatalkan). */
  tagihanPeriode: TagihanDasar[]
  /** Pembayaran yang tanggal bayarnya jatuh di bulan laporan. */
  pembayaranBulan: { jumlah: number; metode: MetodeBayar }[]
  /** Semua pembayaran atas tagihan periode ini (untuk menentukan tanggal pelunasan). */
  pembayaranTagihan: { invoice_id: string; jumlah: number; dibayar_pada: string }[]
  /** Total sisa semua tagihan yang telat saat ini. */
  tunggakanTotal: number
}

/** Tanggal (WIB) saat total pembayaran pertama kali mencapai jumlah tagihan; null bila belum lunas. */
export function tanggalLunas(
  jumlahTagihan: number,
  pembayaran: { jumlah: number; dibayar_pada: string }[],
): string | null {
  const urut = [...pembayaran].sort((a, b) => Date.parse(a.dibayar_pada) - Date.parse(b.dibayar_pada))
  let total = 0
  for (const p of urut) {
    total += p.jumlah
    if (total >= jumlahTagihan) return tanggalWIB(p.dibayar_pada)
  }
  return null
}

/**
 * Hitung laporan bulanan. Fungsi murni (tanpa akses jaringan) supaya mudah diuji.
 *
 * Disiplin bayar = tagihan periode ini yang lunas pada/sebelum jatuh tempo
 * dibagi tagihan periode ini yang sudah lunas atau sudah telat.
 * Tagihan yang belum jatuh tempo dan belum lunas belum dinilai.
 */
export function hitungLaporan(d: DataLaporan): LaporanBulanan {
  const bayarPerTagihan = new Map<string, { jumlah: number; dibayar_pada: string }[]>()
  for (const p of d.pembayaranTagihan) {
    const daftar = bayarPerTagihan.get(p.invoice_id) ?? []
    daftar.push({ jumlah: p.jumlah, dibayar_pada: p.dibayar_pada })
    bayarPerTagihan.set(p.invoice_id, daftar)
  }

  let totalDitagih = 0
  let terkumpul = 0
  let tunggakanPeriode = 0
  let dinilai = 0
  let tepatWaktu = 0

  for (const t of d.tagihanPeriode) {
    totalDitagih += t.jumlah
    terkumpul += Math.min(t.dibayar, t.jumlah)
    if (t.telat) tunggakanPeriode += t.sisa
    if (t.jumlah <= 0) continue

    if (t.status === 'lunas' || t.telat) {
      dinilai += 1
      const lunasPada =
        t.status === 'lunas' ? tanggalLunas(t.jumlah, bayarPerTagihan.get(t.id) ?? []) : null
      if (lunasPada && lunasPada <= t.jatuhTempo) tepatWaktu += 1
    }
  }

  let pemasukan = 0
  let pemasukanTunai = 0
  let pemasukanTransfer = 0
  let pemasukanQris = 0
  let pemasukanLain = 0
  for (const p of d.pembayaranBulan) {
    pemasukan += p.jumlah
    if (p.metode === 'tunai') pemasukanTunai += p.jumlah
    else if (p.metode === 'transfer') pemasukanTransfer += p.jumlah
    else if (p.metode === 'qris') pemasukanQris += p.jumlah
    else pemasukanLain += p.jumlah
  }

  return {
    bulan: d.bulan,
    pemasukan,
    pemasukanTunai,
    pemasukanTransfer,
    pemasukanQris,
    pemasukanLain,
    jumlahPembayaran: d.pembayaranBulan.length,
    jumlahTagihan: d.tagihanPeriode.length,
    totalDitagih,
    terkumpul,
    tunggakanPeriode,
    tunggakanTotal: d.tunggakanTotal,
    dinilai,
    tepatWaktu,
    disiplinPersen: dinilai > 0 ? Math.round((tepatWaktu / dinilai) * 100) : null,
  }
}
