import { supabase } from '../../lib/supabase'
import { ambilKonteksAkses, boleh } from '../akses'
import type { Payment, Tagihan } from '../../lib/types'
import { hitungLaporan } from './laporan'
import { awalBulanIso, bulanIniWIB, geserBulan, tanggalKeIso } from './tanggal'
import type {
  FilterTagihan,
  InputPembayaran,
  KampungAktif,
  LaporanBulanan,
  PembayaranItem,
  TagihanDasar,
  TagihanItem,
} from './types'

/** Bucket Storage privat untuk foto bukti (dibuat lewat sql/usulan_bukti_bayar.sql). */
export const BUCKET_BUKTI = 'bukti-bayar'
export const MAKS_UKURAN_BUKTI = 5 * 1024 * 1024

const EKSTENSI_GAMBAR: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
}

function petaDasar(row: Tagihan): TagihanDasar | null {
  if (!row.id || !row.periode || !row.jatuh_tempo || !row.status) return null
  return {
    id: row.id,
    kampungId: row.kampung_id ?? '',
    tenantId: row.tenant_id ?? '',
    periode: row.periode,
    jumlah: row.jumlah ?? 0,
    dibayar: row.dibayar ?? 0,
    sisa: row.sisa ?? 0,
    jatuhTempo: row.jatuh_tempo,
    status: row.status,
    telat: row.telat ?? false,
  }
}

function bukanNull<T>(x: T | null): x is T {
  return x !== null
}

/**
 * Kampung aktif pengguna. Sebagai pengelola (mode kelola) kampung dan izinnya dari kampung_members;
 * sebagai penghuni kampung dari profil dan semua izin kelola mati.
 */
export async function ambilKampungAktif(userId: string): Promise<KampungAktif | null> {
  const ctx = await ambilKonteksAkses(userId)
  if (ctx.mode === 'kelola' && ctx.kampungAktif && boleh(ctx.peran, 'baca')) {
    return {
      id: ctx.kampungAktif.kampungId,
      nama: ctx.kampungAktif.namaKampung,
      pemilik: boleh(ctx.peran, 'operasional'),
      kelola: true,
      bolehKeuangan: boleh(ctx.peran, 'baca_keuangan'),
      bolehKelolaKeuangan: boleh(ctx.peran, 'keuangan'),
    }
  }

  const { data: profil, error: errProfil } = await supabase.from('profiles').select('kampung_id').eq('id', userId).maybeSingle()
  if (errProfil) throw errProfil
  const kampungId = (profil?.kampung_id as string | null | undefined) ?? null
  if (!kampungId) return null

  const { data: kampung, error: errKampung } = await supabase.from('kampung').select('id, nama').eq('id', kampungId).maybeSingle()
  if (errKampung) throw errKampung
  if (!kampung) return null
  return {
    id: kampung.id as string,
    nama: kampung.nama as string,
    pemilik: false,
    kelola: false,
    bolehKeuangan: false,
    bolehKelolaKeuangan: false,
  }
}

/** Daftar tagihan (maks. 200) dengan nama penghuni dan kode kamar. periode = 'YYYY-MM' atau null untuk semua. */
export async function daftarTagihan(
  kampungId: string,
  filter: FilterTagihan,
  periode: string | null,
): Promise<TagihanItem[]> {
  let q = supabase
    .from('v_tagihan')
    .select('*')
    .eq('kampung_id', kampungId)
    .neq('status', 'dibatalkan')
    .order('jatuh_tempo', { ascending: filter === 'belum' || filter === 'telat' })
    .limit(200)

  if (periode) q = q.eq('periode', `${periode}-01`)
  if (filter === 'lunas') q = q.eq('status', 'lunas')
  else if (filter === 'telat') q = q.eq('telat', true)
  else if (filter === 'belum') q = q.in('status', ['belum_bayar', 'sebagian']).eq('telat', false)

  const [tagihanRes, penghuniRes, kamarRes] = await Promise.all([
    q,
    supabase.from('tenants').select('id, nama, room_id').eq('kampung_id', kampungId),
    supabase.from('rooms').select('id, kode').eq('kampung_id', kampungId),
  ])
  if (tagihanRes.error) throw tagihanRes.error
  if (penghuniRes.error) throw penghuniRes.error
  if (kamarRes.error) throw kamarRes.error

  const kodeKamar = new Map<string, string>()
  for (const r of (kamarRes.data ?? []) as { id: string; kode: string }[]) kodeKamar.set(r.id, r.kode)
  const penghuni = new Map<string, { nama: string; kode: string | null }>()
  for (const t of (penghuniRes.data ?? []) as { id: string; nama: string; room_id: string | null }[]) {
    penghuni.set(t.id, { nama: t.nama, kode: t.room_id ? (kodeKamar.get(t.room_id) ?? null) : null })
  }

  return ((tagihanRes.data ?? []) as Tagihan[])
    .map(petaDasar)
    .filter(bukanNull)
    .map((t) => {
      const p = penghuni.get(t.tenantId)
      return { ...t, namaPenghuni: p?.nama ?? 'Penghuni', kodeKamar: p?.kode ?? null }
    })
}

/** Jalankan fungsi SQL generate_tagihan_bulanan untuk bulan berjalan (hanya kampung milik pengguna, lewat RLS). Mengembalikan jumlah tagihan baru. */
export async function buatTagihanBulanIni(): Promise<number> {
  const { data, error } = await supabase.rpc('generate_tagihan_bulanan', {
    p_periode: `${bulanIniWIB()}-01`,
  })
  if (error) throw error
  return typeof data === 'number' ? data : 0
}

async function unggahBukti(kampungId: string, tagihanId: string, file: File): Promise<string> {
  const ekstensi = EKSTENSI_GAMBAR[file.type] ?? 'jpg'
  const path = `${kampungId}/${tagihanId}/${crypto.randomUUID()}.${ekstensi}`
  const { error } = await supabase.storage
    .from(BUCKET_BUKTI)
    .upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return path
}

/**
 * Catat pembayaran manual. Foto bukti diunggah dulu; bila penyimpanan pembayaran gagal, fotonya dihapus lagi.
 * Status tagihan diperbarui otomatis oleh trigger payments_sinkron_status.
 * Kolom bukti_url hanya dikirim bila ada foto, jadi pembayaran tanpa foto tetap jalan sebelum migrasi bukti dipasang.
 */
export async function catatPembayaran(input: InputPembayaran): Promise<void> {
  let pathBukti: string | null = null
  if (input.bukti) pathBukti = await unggahBukti(input.kampungId, input.tagihanId, input.bukti)

  const { error } = await supabase.from('payments').insert({
    kampung_id: input.kampungId,
    invoice_id: input.tagihanId,
    jumlah: input.jumlah,
    metode: input.metode,
    dibayar_pada: tanggalKeIso(input.tanggal),
    catatan: input.catatan?.trim() ? input.catatan.trim() : null,
    ...(pathBukti ? { bukti_url: pathBukti } : {}),
  })

  if (error) {
    if (pathBukti) {
      try {
        await supabase.storage.from(BUCKET_BUKTI).remove([pathBukti])
      } catch {
        // pembersihan best-effort; berkas yatim tidak berbahaya
      }
    }
    throw error
  }
}

export async function riwayatPembayaran(tagihanId: string): Promise<PembayaranItem[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('invoice_id', tagihanId)
    .order('dibayar_pada', { ascending: false })
  if (error) throw error
  return (data ?? []) as PembayaranItem[]
}

/** Tautan sementara (5 menit) ke foto bukti di bucket privat. */
export async function urlBukti(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET_BUKTI).createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}

/** Laporan keuangan satu bulan (bulan = 'YYYY-MM'). */
export async function ambilLaporan(kampungId: string, bulan: string): Promise<LaporanBulanan> {
  const awal = awalBulanIso(bulan)
  const akhir = awalBulanIso(geserBulan(bulan, 1))

  const [tagihanRes, bayarRes, tunggakRes] = await Promise.all([
    supabase
      .from('v_tagihan')
      .select('*')
      .eq('kampung_id', kampungId)
      .eq('periode', `${bulan}-01`)
      .neq('status', 'dibatalkan'),
    supabase
      .from('payments')
      .select('jumlah, metode')
      .eq('kampung_id', kampungId)
      .gte('dibayar_pada', awal)
      .lt('dibayar_pada', akhir),
    supabase.from('v_tagihan').select('sisa').eq('kampung_id', kampungId).eq('telat', true),
  ])
  if (tagihanRes.error) throw tagihanRes.error
  if (bayarRes.error) throw bayarRes.error
  if (tunggakRes.error) throw tunggakRes.error

  const tagihanPeriode = ((tagihanRes.data ?? []) as Tagihan[]).map(petaDasar).filter(bukanNull)

  let pembayaranTagihan: { invoice_id: string; jumlah: number; dibayar_pada: string }[] = []
  if (tagihanPeriode.length > 0) {
    const { data, error } = await supabase
      .from('payments')
      .select('invoice_id, jumlah, dibayar_pada')
      .eq('kampung_id', kampungId)
      .in(
        'invoice_id',
        tagihanPeriode.map((t) => t.id),
      )
    if (error) throw error
    pembayaranTagihan = (data ?? []) as Pick<Payment, 'invoice_id' | 'jumlah' | 'dibayar_pada'>[]
  }

  const tunggakanTotal = ((tunggakRes.data ?? []) as { sisa: number | null }[]).reduce(
    (jumlah, r) => jumlah + (r.sisa ?? 0),
    0,
  )

  return hitungLaporan({
    bulan,
    tagihanPeriode,
    pembayaranBulan: (bayarRes.data ?? []) as Pick<Payment, 'jumlah' | 'metode'>[],
    pembayaranTagihan,
    tunggakanTotal,
  })
}
