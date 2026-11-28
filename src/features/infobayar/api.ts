import { supabase } from '../../lib/supabase'
import type { InfoBayar } from './tipe'

export const BUCKET_INFO_BAYAR = 'info-bayar'
export const MAKS_UKURAN_QRIS = 5 * 1024 * 1024
const MASA_BERLAKU_URL_DETIK = 3600

/** Hanya format yang bisa ditampilkan semua peramban. */
export const EKSTENSI_QRIS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

interface BarisInfo {
  bank_nama: string | null
  bank_rekening: string | null
  bank_atas_nama: string | null
  kontak_wa: string | null
  catatan: string | null
  qris_path: string | null
}

function kosongKeNull(teks: string): string | null {
  const bersih = teks.trim()
  return bersih ? bersih : null
}

/** Info pembayaran satu kos; null bila pemilik belum mengisi. */
export async function ambilInfoBayar(kampungId: string): Promise<InfoBayar | null> {
  const { data, error } = await supabase
    .from('payment_info')
    .select('bank_nama, bank_rekening, bank_atas_nama, kontak_wa, catatan, qris_path')
    .eq('kampung_id', kampungId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const r = data as BarisInfo
  return {
    bankNama: r.bank_nama ?? '',
    bankRekening: r.bank_rekening ?? '',
    bankAtasNama: r.bank_atas_nama ?? '',
    kontakWa: r.kontak_wa ?? '',
    catatan: r.catatan ?? '',
    qrisPath: r.qris_path,
  }
}

/** Simpan (buat atau timpa) info pembayaran satu kos. Hanya pemilik yang lolos RLS. */
export async function simpanInfoBayar(kampungId: string, info: InfoBayar): Promise<void> {
  const { error } = await supabase.from('payment_info').upsert(
    {
      kampung_id: kampungId,
      bank_nama: kosongKeNull(info.bankNama),
      bank_rekening: kosongKeNull(info.bankRekening),
      bank_atas_nama: kosongKeNull(info.bankAtasNama),
      kontak_wa: kosongKeNull(info.kontakWa),
      catatan: kosongKeNull(info.catatan),
      qris_path: info.qrisPath,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'kampung_id' },
  )
  if (error) throw error
}

/** Unggah gambar QRIS; mengembalikan path berkas di Storage. */
export async function unggahQris(kampungId: string, file: File): Promise<string> {
  const ekstensi = EKSTENSI_QRIS[file.type] ?? 'png'
  const path = `${kampungId}/qris-${crypto.randomUUID()}.${ekstensi}`
  const { error } = await supabase.storage
    .from(BUCKET_INFO_BAYAR)
    .upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return path
}

/** Hapus berkas QRIS lama. Best-effort: berkas yatim tidak berbahaya, jadi kegagalan diabaikan. */
export async function hapusBerkasQris(path: string): Promise<void> {
  try {
    await supabase.storage.from(BUCKET_INFO_BAYAR).remove([path])
  } catch {
    // diabaikan
  }
}

/** Tautan sementara (1 jam) ke gambar QRIS di bucket privat. */
export async function urlQris(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET_INFO_BAYAR).createSignedUrl(path, MASA_BERLAKU_URL_DETIK)
  if (error) throw error
  return data.signedUrl
}
