import { supabase } from '../../lib/supabase'
import { kompresGambar } from './kompres'
import type { BuktiMasuk, BuktiSaya, StatusBukti } from './tipe'

/** Bucket privat yang sama dengan foto bukti yang dicatat pemilik. */
export const BUCKET = 'bukti-bayar'

interface BarisBukti {
  id: string
  kampung_id: string
  invoice_id: string
  tenant_id: string
  file_path: string | null
  jumlah_klaim: number | null
  catatan: string | null
  status: StatusBukti
  alasan_tolak: string | null
  created_at: string
}

// ------------------------------------------------------------------ penghuni

export interface InputKirimBukti {
  invoiceId: string
  berkas: File
  /** Nominal yang ditransfer; kosong = pemilik yang menentukan saat menyetujui. */
  jumlah?: number | null
  catatan?: string
}

/** Kirim bukti transfer: gambar dikecilkan, diunggah ke Storage, lalu dicatat menunggu ditinjau. */
export async function kirimBukti(input: InputKirimBukti): Promise<void> {
  const { data: tagihan, error: errTagihan } = await supabase
    .from('invoices')
    .select('id, kampung_id, tenant_id')
    .eq('id', input.invoiceId)
    .maybeSingle()
  if (errTagihan) throw errTagihan
  if (!tagihan) throw new Error('Tagihan tidak ditemukan.')

  const gambar = await kompresGambar(input.berkas)
  const path = `${tagihan.kampung_id}/${tagihan.id}/${crypto.randomUUID()}.jpg`

  const { error: errUnggah } = await supabase.storage
    .from(BUCKET)
    .upload(path, gambar, { contentType: 'image/jpeg', upsert: false })
  if (errUnggah) throw errUnggah

  const { error } = await supabase.from('payment_proofs').insert({
    kampung_id: tagihan.kampung_id,
    invoice_id: tagihan.id,
    tenant_id: tagihan.tenant_id,
    file_path: path,
    jumlah_klaim: input.jumlah ?? null,
    catatan: input.catatan?.trim() ? input.catatan.trim().slice(0, 300) : null,
  })
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]).catch(() => undefined)
    throw error
  }
}

/** Bukti yang pernah dikirim penghuni untuk satu tagihan, terbaru dulu. */
export async function buktiSaya(invoiceId: string): Promise<BuktiSaya[]> {
  const { data, error } = await supabase
    .from('payment_proofs')
    .select('id, status, jumlah_klaim, alasan_tolak, file_path, created_at')
    .eq('invoice_id', invoiceId)
    .order('created_at', { ascending: false })
    .limit(5)
  if (error) throw error
  return ((data ?? []) as BarisBukti[]).map((b) => ({
    id: b.id,
    status: b.status,
    jumlahKlaim: b.jumlah_klaim,
    alasanTolak: b.alasan_tolak,
    filePath: b.file_path,
    dibuat: b.created_at,
  }))
}

/** Batalkan bukti yang masih menunggu: file dihapus dulu, lalu barisnya. */
export async function batalkanBukti(id: string, filePath: string | null): Promise<void> {
  if (filePath) {
    const { error } = await supabase.storage.from(BUCKET).remove([filePath])
    if (error) throw error
  }
  const { error } = await supabase.from('payment_proofs').delete().eq('id', id)
  if (error) throw error
}

// ------------------------------------------------------------------- pemilik

/** Bukti yang menunggu ditinjau, terlama dulu, lengkap dengan nama penghuni dan sisa tagihan. */
export async function antrianBukti(kampungId: string): Promise<BuktiMasuk[]> {
  const { data, error } = await supabase
    .from('payment_proofs')
    .select('id, kampung_id, invoice_id, tenant_id, file_path, jumlah_klaim, catatan, status, alasan_tolak, created_at')
    .eq('kampung_id', kampungId)
    .eq('status', 'menunggu')
    .not('file_path', 'is', null)
    .order('created_at', { ascending: true })
    .limit(50)
  if (error) throw error
  const baris = (data ?? []) as BarisBukti[]
  if (baris.length === 0) return []

  const [penghuniRes, tagihanRes] = await Promise.all([
    supabase.from('tenants').select('id, nama').in('id', [...new Set(baris.map((b) => b.tenant_id))]),
    supabase.from('v_tagihan').select('id, periode, sisa').in('id', [...new Set(baris.map((b) => b.invoice_id))]),
  ])
  if (penghuniRes.error) throw penghuniRes.error
  if (tagihanRes.error) throw tagihanRes.error
  const nama = new Map((penghuniRes.data ?? []).map((p) => [p.id as string, p.nama as string]))
  const tagihan = new Map(
    (tagihanRes.data ?? []).map((t) => [t.id as string, { periode: t.periode as string, sisa: Number(t.sisa ?? 0) }]),
  )

  return baris.map((b) => ({
    id: b.id,
    filePath: b.file_path as string,
    jumlahKlaim: b.jumlah_klaim,
    catatan: b.catatan,
    dibuat: b.created_at,
    namaPenghuni: nama.get(b.tenant_id) ?? 'Penghuni',
    periode: tagihan.get(b.invoice_id)?.periode ?? '',
    sisa: tagihan.get(b.invoice_id)?.sisa ?? 0,
  }))
}

/** Tautan sementara (5 menit) untuk melihat gambar bukti. */
export async function urlFileBukti(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}

/**
 * Hapus file bukti dari Storage lalu tandai di database. Tidak melempar galat: bila gagal,
 * file_path dibiarkan terisi dan akan dicoba lagi oleh `bersihkanFileBukti`. Mengembalikan true bila file sudah terhapus.
 */
export async function hapusFileBukti(id: string, path: string | null): Promise<boolean> {
  try {
    if (path) {
      const { error } = await supabase.storage.from(BUCKET).remove([path])
      if (error) return false
    }
    const { error } = await supabase.rpc('tandai_file_bukti_dihapus', { p_bukti: id })
    return !error
  } catch {
    return false
  }
}

/** Setujui bukti: pembayaran tercatat, lalu file gambar otomatis dihapus. */
export async function setujuiBukti(id: string, jumlah: number | null): Promise<{ fileTerhapus: boolean }> {
  const { data, error } = await supabase.rpc('setujui_bukti', { p_bukti: id, p_jumlah: jumlah })
  if (error) throw error
  return { fileTerhapus: await hapusFileBukti(id, (data as string | null) ?? null) }
}

/** Tolak bukti: ditandai ditolak (penghuni bisa mengirim ulang), file gambar otomatis dihapus. */
export async function tolakBukti(id: string, alasan: string): Promise<{ fileTerhapus: boolean }> {
  const { data, error } = await supabase.rpc('tolak_bukti', { p_bukti: id, p_alasan: alasan })
  if (error) throw error
  return { fileTerhapus: await hapusFileBukti(id, (data as string | null) ?? null) }
}

/**
 * Self-healing: hapus file bukti yang sudah ditinjau tapi masih tersisa di Storage
 * (mis. koneksi putus tepat setelah menyetujui). Dipanggil saat pemilik membuka halaman tagihan.
 */
export async function bersihkanFileBukti(kampungId: string): Promise<number> {
  const { data, error } = await supabase
    .from('payment_proofs')
    .select('id, file_path')
    .eq('kampung_id', kampungId)
    .in('status', ['disetujui', 'ditolak'])
    .not('file_path', 'is', null)
    .limit(50)
  if (error || !data) return 0
  let terhapus = 0
  for (const b of data as { id: string; file_path: string }[]) {
    if (await hapusFileBukti(b.id, b.file_path)) terhapus += 1
  }
  return terhapus
}
