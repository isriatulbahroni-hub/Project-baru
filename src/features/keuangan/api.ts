import { supabase } from '../../lib/supabase'
import { tanggalWIB } from '../../lib/tanggal'
import type { DataKeuangan, TransaksiKas } from './hitung'
import type { InputPengeluaran, Pengeluaran, Vendor } from './types'

/** Bucket privat yang sama dengan bukti bayar tagihan; nota disimpan di `${kampung}/pengeluaran/...`. */
const BUCKET = 'bukti-bayar'
const MAKS_NOTA = 5 * 1024 * 1024
const EKSTENSI: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'application/pdf': 'pdf',
}

/** Awal bulan 00:00 WIB sebagai ISO UTC. */
function awalWaktu(tanggal: string): string {
  return new Date(`${tanggal}T00:00:00+07:00`).toISOString()
}
/** Batas atas eksklusif: awal hari setelah `tanggal`. */
function akhirWaktu(tanggal: string): string {
  return new Date(new Date(`${tanggal}T00:00:00+07:00`).getTime() + 86_400_000).toISOString()
}

/** Kesalahan validasi berpesan Indonesia yang aman ditampilkan apa adanya ke pengguna. */
export class KesalahanInput extends Error {}

export async function daftarVendor(kampungId: string): Promise<Vendor[]> {
  const { data, error } = await supabase
    .from('vendors')
    .select('id, nama')
    .eq('kampung_id', kampungId)
    .order('nama', { ascending: true })
  if (error) throw error
  return (data ?? []) as Vendor[]
}

export async function tambahVendor(kampungId: string, nama: string): Promise<void> {
  const bersih = nama.trim()
  if (!bersih) throw new KesalahanInput('Nama vendor wajib diisi.')
  const { error } = await supabase.from('vendors').insert({ kampung_id: kampungId, nama: bersih })
  if (error) throw error
}

export async function daftarPengeluaran(kampungId: string, dari: string, sampai: string): Promise<Pengeluaran[]> {
  const { data, error } = await supabase
    .from('v_pengeluaran')
    .select('*')
    .eq('kampung_id', kampungId)
    .eq('dibatalkan', false)
    .gte('tanggal', dari)
    .lte('tanggal', sampai)
    .order('tanggal', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as Pengeluaran[]
}

/** Hutang vendor yang belum lunas (semua periode), jatuh tempo terdekat dulu. */
export async function daftarHutang(kampungId: string): Promise<Pengeluaran[]> {
  const { data, error } = await supabase
    .from('v_pengeluaran')
    .select('*')
    .eq('kampung_id', kampungId)
    .eq('dibatalkan', false)
    .gt('sisa_hutang', 0)
    .order('jatuh_tempo', { ascending: true, nullsFirst: false })
    .limit(200)
  if (error) throw error
  return (data ?? []) as Pengeluaran[]
}

async function unggahNota(kampungId: string, file: File): Promise<string> {
  if (file.size > MAKS_NOTA) throw new KesalahanInput('Ukuran nota maksimal 5 MB.')
  const ekstensi = EKSTENSI[file.type]
  if (!ekstensi) throw new KesalahanInput('Nota harus berupa foto (JPG/PNG/WEBP/HEIC) atau PDF.')
  const path = `${kampungId}/pengeluaran/${crypto.randomUUID()}.${ekstensi}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return path
}

/**
 * Catat pengeluaran. Bila `dibayarSekarang` > 0 pembayarannya ikut dicatat; sisanya menjadi hutang vendor.
 * Bila langkah berikutnya gagal, baris/nota yang sudah masuk dibersihkan lagi (best-effort).
 */
export async function catatPengeluaran(input: InputPengeluaran): Promise<void> {
  if (!Number.isSafeInteger(input.jumlah) || input.jumlah <= 0) throw new KesalahanInput('Jumlah harus lebih dari nol.')
  if (!Number.isSafeInteger(input.dibayarSekarang) || input.dibayarSekarang < 0 || input.dibayarSekarang > input.jumlah) {
    throw new KesalahanInput('Nominal yang dibayar tidak boleh melebihi jumlah pengeluaran.')
  }
  const hutang = input.dibayarSekarang < input.jumlah
  if (hutang && !input.vendorId) throw new KesalahanInput('Pilih vendor untuk pengeluaran yang belum lunas.')

  const path = input.nota ? await unggahNota(input.kampungId, input.nota) : null
  const hapusNota = async () => {
    if (!path) return
    try {
      await supabase.storage.from(BUCKET).remove([path])
    } catch {
      // pembersihan best-effort
    }
  }

  const { data, error } = await supabase
    .from('expenses')
    .insert({
      kampung_id: input.kampungId,
      vendor_id: input.vendorId ?? null,
      kategori: input.kategori,
      tanggal: input.tanggal,
      jumlah: input.jumlah,
      keterangan: input.keterangan?.trim() ? input.keterangan.trim() : null,
      jatuh_tempo: hutang ? (input.jatuhTempo ?? null) : null,
      bukti_url: path,
    })
    .select('id')
    .single()
  if (error) {
    await hapusNota()
    throw error
  }

  if (input.dibayarSekarang > 0) {
    const { error: errBayar } = await supabase.from('expense_payments').insert({
      kampung_id: input.kampungId,
      expense_id: data.id as string,
      jumlah: input.dibayarSekarang,
      tanggal: input.tanggal,
    })
    if (errBayar) {
      await supabase.from('expenses').delete().eq('id', data.id as string)
      await hapusNota()
      throw errBayar
    }
  }
}

export async function bayarHutang(kampungId: string, expenseId: string, jumlah: number, tanggal: string): Promise<void> {
  if (!Number.isSafeInteger(jumlah) || jumlah <= 0) throw new KesalahanInput('Jumlah harus lebih dari nol.')
  const { error } = await supabase
    .from('expense_payments')
    .insert({ kampung_id: kampungId, expense_id: expenseId, jumlah, tanggal })
  if (error) throw error
}

export async function catatPemasukanLain(input: {
  kampungId: string
  kategori: 'deposit_hangus' | 'denda' | 'laundry' | 'parkir' | 'lainnya'
  tanggal: string
  jumlah: number
  keterangan?: string
}): Promise<void> {
  if (!Number.isSafeInteger(input.jumlah) || input.jumlah <= 0) throw new KesalahanInput('Jumlah harus lebih dari nol.')
  const { error } = await supabase.from('other_income').insert({
    kampung_id: input.kampungId,
    kategori: input.kategori,
    tanggal: input.tanggal,
    jumlah: input.jumlah,
    keterangan: input.keterangan?.trim() ? input.keterangan.trim() : null,
  })
  if (error) throw error
}

/** Catat pengembalian uang. Database menolak bila melebihi kelebihan bayar tagihan. */
export async function catatRefund(input: {
  kampungId: string
  tagihanId: string
  jumlah: number
  tanggal: string
  alasan?: string
}): Promise<void> {
  if (!Number.isSafeInteger(input.jumlah) || input.jumlah <= 0) throw new KesalahanInput('Jumlah harus lebih dari nol.')
  const { error } = await supabase.from('refunds').insert({
    kampung_id: input.kampungId,
    invoice_id: input.tagihanId,
    jumlah: input.jumlah,
    tanggal: input.tanggal,
    alasan: input.alasan?.trim() ? input.alasan.trim() : null,
  })
  if (error) throw error
}

export interface DataLaporanMentah extends DataKeuangan {
  /** Transaksi bernarasi untuk buku kas. */
  kas: TransaksiKas[]
}

/** Ambil semua data keuangan rentang [dari, sampai] (YYYY-MM-DD, WIB, inklusif). */
export async function ambilDataKeuangan(kampungId: string, dari: string, sampai: string): Promise<DataLaporanMentah> {
  const [bayar, lain, refund, beban, bayarBeban] = await Promise.all([
    supabase
      .from('payments')
      .select('jumlah, dibayar_pada, metode')
      .eq('kampung_id', kampungId)
      .gte('dibayar_pada', awalWaktu(dari))
      .lt('dibayar_pada', akhirWaktu(sampai))
      .limit(5000),
    supabase
      .from('other_income')
      .select('jumlah, tanggal, kategori, keterangan')
      .eq('kampung_id', kampungId)
      .gte('tanggal', dari)
      .lte('tanggal', sampai)
      .limit(5000),
    supabase
      .from('refunds')
      .select('jumlah, tanggal, alasan')
      .eq('kampung_id', kampungId)
      .gte('tanggal', dari)
      .lte('tanggal', sampai)
      .limit(5000),
    supabase
      .from('expenses')
      .select('jumlah, tanggal, kategori, keterangan')
      .eq('kampung_id', kampungId)
      .eq('dibatalkan', false)
      .gte('tanggal', dari)
      .lte('tanggal', sampai)
      .limit(5000),
    supabase
      .from('expense_payments')
      .select('jumlah, tanggal, catatan')
      .eq('kampung_id', kampungId)
      .gte('tanggal', dari)
      .lte('tanggal', sampai)
      .limit(5000),
  ])
  for (const r of [bayar, lain, refund, beban, bayarBeban]) if (r.error) throw r.error

  type Baris = { jumlah: number; tanggal: string; kategori?: string; keterangan?: string | null; alasan?: string | null; catatan?: string | null }
  const pembayaran = ((bayar.data ?? []) as { jumlah: number; dibayar_pada: string; metode: string }[]).map((p) => ({
    tanggal: tanggalWIB(p.dibayar_pada),
    jumlah: p.jumlah,
    metode: p.metode,
  }))
  const pemasukanLain = (lain.data ?? []) as Baris[]
  const refunds = (refund.data ?? []) as Baris[]
  const pengeluaran = (beban.data ?? []) as Baris[]
  const bayarPengeluaran = (bayarBeban.data ?? []) as Baris[]

  const kas: TransaksiKas[] = [
    ...pembayaran.map((p) => ({ tanggal: p.tanggal, keterangan: `Pembayaran tagihan (${p.metode})`, arah: 'masuk' as const, jumlah: p.jumlah })),
    ...pemasukanLain.map((p) => ({ tanggal: p.tanggal, keterangan: `Pemasukan lain: ${p.kategori ?? ''}${p.keterangan ? ` - ${p.keterangan}` : ''}`, arah: 'masuk' as const, jumlah: p.jumlah })),
    ...refunds.map((p) => ({ tanggal: p.tanggal, keterangan: `Pengembalian uang${p.alasan ? ` - ${p.alasan}` : ''}`, arah: 'keluar' as const, jumlah: p.jumlah })),
    ...bayarPengeluaran.map((p) => ({ tanggal: p.tanggal, keterangan: `Bayar pengeluaran${p.catatan ? ` - ${p.catatan}` : ''}`, arah: 'keluar' as const, jumlah: p.jumlah })),
  ]

  return {
    pembayaran: pembayaran.map((p) => ({ tanggal: p.tanggal, jumlah: p.jumlah })),
    pemasukanLain: pemasukanLain.map((p) => ({ tanggal: p.tanggal, jumlah: p.jumlah })),
    refund: refunds.map((p) => ({ tanggal: p.tanggal, jumlah: p.jumlah })),
    pengeluaran: pengeluaran.map((p) => ({ tanggal: p.tanggal, jumlah: p.jumlah, kategori: p.kategori ?? 'lainnya' })),
    bayarPengeluaran: bayarPengeluaran.map((p) => ({ tanggal: p.tanggal, jumlah: p.jumlah })),
    kas,
  }
}

/** Tautan sementara (5 menit) ke nota di bucket privat. */
export async function urlNota(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}
