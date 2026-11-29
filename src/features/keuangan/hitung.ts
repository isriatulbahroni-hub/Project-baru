/**
 * Hitungan keuangan murni (tanpa jaringan, tanpa impor) supaya mudah diuji.
 * Semua nominal = rupiah bilangan bulat. Pembulatan: Math.round (setengah ke atas) hanya
 * di titik pecahan muncul (prorata, tarif x pemakaian desimal).
 */

export type JenisItem = 'sewa' | 'listrik' | 'air' | 'wifi' | 'parkir' | 'laundry' | 'tambahan'

export interface ItemTagihan {
  jenis: JenisItem
  keterangan?: string
  kuantitas: number
  hargaSatuan: number
}

function pastikanRupiah(nilai: number, nama: string): void {
  if (!Number.isSafeInteger(nilai) || nilai < 0) {
    throw new RangeError(`${nama} harus bilangan bulat rupiah >= 0`)
  }
}

/** Jumlah satu baris rincian (kuantitas x harga satuan), sama dengan kolom generated di database. */
export function jumlahItem(i: Pick<ItemTagihan, 'kuantitas' | 'hargaSatuan'>): number {
  if (!Number.isSafeInteger(i.kuantitas) || i.kuantitas <= 0) throw new RangeError('kuantitas harus bilangan bulat > 0')
  pastikanRupiah(i.hargaSatuan, 'hargaSatuan')
  return i.kuantitas * i.hargaSatuan
}

export function totalItem(items: Pick<ItemTagihan, 'kuantitas' | 'hargaSatuan'>[]): number {
  return items.reduce((t, i) => t + jumlahItem(i), 0)
}

export interface HitungMeter {
  /** Pemakaian = angka akhir - angka awal (boleh desimal, mis. m3 air). */
  pemakaian: number
  jumlah: number
}

/** Biaya listrik/air dari pembacaan meter. Tarif per satuan (rupiah) dan biaya tetap (abonemen) opsional. */
export function hitungBiayaMeter(awal: number, akhir: number, tarif: number, biayaTetap = 0): HitungMeter {
  if (!Number.isFinite(awal) || !Number.isFinite(akhir) || awal < 0) throw new RangeError('angka meter tidak valid')
  if (akhir < awal) throw new RangeError('angka akhir tidak boleh lebih kecil dari angka awal')
  pastikanRupiah(tarif, 'tarif')
  pastikanRupiah(biayaTetap, 'biayaTetap')
  // Selisih desimal dibulatkan ke 3 angka dulu agar 0.1+0.2 tidak menghasilkan pecahan liar.
  const pemakaian = Math.round((akhir - awal) * 1000) / 1000
  return { pemakaian, jumlah: Math.round(pemakaian * tarif) + biayaTetap }
}

/** Jumlah hari dalam bulan 'YYYY-MM' (28/29/30/31). */
export function hariDalamBulan(bulan: string): number {
  const [t, b] = bulan.split('-').map(Number)
  return new Date(Date.UTC(t, b, 0)).getUTCDate()
}

/** Jatuh tempo sebuah bulan: tanggal mulai kontrak, dipotong ke akhir bulan (sama dengan generate_tagihan_bulanan). */
export function jatuhTempo(tanggalMulai: string, bulan: string): string {
  const hari = Math.min(Number(tanggalMulai.slice(8, 10)), hariDalamBulan(bulan))
  return `${bulan}-${String(hari).padStart(2, '0')}`
}

/** Sewa prorata untuk bulan pertama: (hari tersisa termasuk hari mulai) / hari dalam bulan. */
export function sewaProrata(hargaBulanan: number, tanggalMulai: string): number {
  pastikanRupiah(hargaBulanan, 'hargaBulanan')
  const bulan = tanggalMulai.slice(0, 7)
  const hari = hariDalamBulan(bulan)
  const sisa = hari - Number(tanggalMulai.slice(8, 10)) + 1
  return Math.round((hargaBulanan * sisa) / hari)
}

export type StatusBayar = 'belum_bayar' | 'sebagian' | 'lunas'

/** Status hanya dari total pembayaran tercatat (sama dengan trigger database). */
export function statusDariPembayaran(jumlah: number, dibayar: number): StatusBayar {
  if (jumlah > 0 && dibayar >= jumlah) return 'lunas'
  return dibayar > 0 ? 'sebagian' : 'belum_bayar'
}

export interface RingkasTagihan {
  sisa: number
  /** Kelebihan bayar yang belum dikembalikan. */
  kredit: number
}

export function ringkasTagihan(jumlah: number, dibayar: number, refund = 0): RingkasTagihan {
  const bersih = dibayar - refund
  return { sisa: Math.max(jumlah - bersih, 0), kredit: Math.max(bersih - jumlah, 0) }
}

// ------------------------------------------------------------------ laporan

export interface Transaksi {
  /** YYYY-MM-DD (WIB) */
  tanggal: string
  jumlah: number
}

export interface DataKeuangan {
  /** Pembayaran tagihan (payments) */
  pembayaran: Transaksi[]
  /** other_income */
  pemasukanLain: Transaksi[]
  /** Pengembalian uang ke penghuni (refunds) */
  refund: Transaksi[]
  /** Pengeluaran menurut tanggal beban (expenses, tanpa yang dibatalkan) */
  pengeluaran: (Transaksi & { kategori: string })[]
  /** Pembayaran pengeluaran/hutang vendor (expense_payments) */
  bayarPengeluaran: Transaksi[]
}

export interface LabaRugi {
  pendapatanSewa: number
  pemasukanLain: number
  refund: number
  totalPendapatan: number
  bebanPerKategori: Record<string, number>
  totalBeban: number
  laba: number
}

export interface ArusKas {
  masuk: number
  keluar: number
  bersih: number
}

const dalam = (t: Transaksi, dari: string, sampai: string) => t.tanggal >= dari && t.tanggal <= sampai
const jumlahkan = (daftar: Transaksi[]) => daftar.reduce((s, t) => s + t.jumlah, 0)

/** Laba rugi satu rentang tanggal [dari, sampai] inklusif. Pendapatan berbasis kas, beban berbasis tanggal nota. */
export function hitungLabaRugi(d: DataKeuangan, dari: string, sampai: string): LabaRugi {
  const pendapatanSewa = jumlahkan(d.pembayaran.filter((t) => dalam(t, dari, sampai)))
  const lain = jumlahkan(d.pemasukanLain.filter((t) => dalam(t, dari, sampai)))
  const refund = jumlahkan(d.refund.filter((t) => dalam(t, dari, sampai)))
  const bebanPerKategori: Record<string, number> = {}
  let totalBeban = 0
  for (const p of d.pengeluaran) {
    if (!dalam(p, dari, sampai)) continue
    bebanPerKategori[p.kategori] = (bebanPerKategori[p.kategori] ?? 0) + p.jumlah
    totalBeban += p.jumlah
  }
  const totalPendapatan = pendapatanSewa + lain - refund
  return { pendapatanSewa, pemasukanLain: lain, refund, totalPendapatan, bebanPerKategori, totalBeban, laba: totalPendapatan - totalBeban }
}

/** Arus kas: uang yang benar-benar masuk/keluar (hutang vendor baru dihitung saat dibayar). */
export function hitungArusKas(d: DataKeuangan, dari: string, sampai: string): ArusKas {
  const masuk =
    jumlahkan(d.pembayaran.filter((t) => dalam(t, dari, sampai))) +
    jumlahkan(d.pemasukanLain.filter((t) => dalam(t, dari, sampai)))
  const keluar =
    jumlahkan(d.bayarPengeluaran.filter((t) => dalam(t, dari, sampai))) +
    jumlahkan(d.refund.filter((t) => dalam(t, dari, sampai)))
  return { masuk, keluar, bersih: masuk - keluar }
}

export interface BarisKas {
  tanggal: string
  keterangan: string
  masuk: number
  keluar: number
  saldo: number
}

export interface TransaksiKas {
  tanggal: string
  keterangan: string
  arah: 'masuk' | 'keluar'
  jumlah: number
}

/** Buku kas: urut tanggal, dengan saldo berjalan mulai dari saldoAwal. Urutan stabil untuk tanggal yang sama. */
export function bukuKas(transaksi: TransaksiKas[], saldoAwal = 0): BarisKas[] {
  const urut = transaksi
    .map((t, i) => ({ t, i }))
    .sort((a, b) => (a.t.tanggal === b.t.tanggal ? a.i - b.i : a.t.tanggal < b.t.tanggal ? -1 : 1))
  let saldo = saldoAwal
  return urut.map(({ t }) => {
    saldo += t.arah === 'masuk' ? t.jumlah : -t.jumlah
    return {
      tanggal: t.tanggal,
      keterangan: t.keterangan,
      masuk: t.arah === 'masuk' ? t.jumlah : 0,
      keluar: t.arah === 'keluar' ? t.jumlah : 0,
      saldo,
    }
  })
}

// --------------------------------------------------------------------- ekspor

/** Satu sel CSV: escape tanda kutip/koma/baris baru, dan netralkan awalan rumus (=,+,-,@) agar aman dibuka di Excel. */
export function selCsv(nilai: string | number | null | undefined): string {
  if (nilai === null || nilai === undefined) return ''
  let s = String(nilai)
  if (typeof nilai === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** CSV dengan BOM UTF-8 dan pemisah koma, baris diakhiri CRLF. */
export function keCsv(kolom: string[], baris: (string | number | null | undefined)[][]): string {
  const semua = [kolom, ...baris].map((b) => b.map(selCsv).join(',')).join('\r\n')
  return `\uFEFF${semua}\r\n`
}
