import { supabase } from '../../lib/supabase'
import type { BarisAudit } from './audit'
import { adalahPeranKampung, boleh, tentukanMode, type ModeTampilan, type PeranKampung } from './izin'

export interface Keanggotaan {
  kampungId: string
  namaKampung: string
  peran: PeranKampung
}

export interface KonteksAkses {
  keanggotaan: Keanggotaan[]
  adalahPenghuni: boolean
  kampungAktif: Keanggotaan | null
  peran: PeranKampung | null
  mode: ModeTampilan
}

const KUNCI = 'kampung-master:akses'

interface Tersimpan {
  kampung: string | null
  mode: string | null
}

export function bacaTersimpan(userId: string | null): Tersimpan {
  try {
    const mentah = window.localStorage.getItem(`${KUNCI}:${userId ?? ''}`)
    if (!mentah) return { kampung: null, mode: null }
    const o = JSON.parse(mentah) as Partial<Tersimpan>
    return { kampung: typeof o.kampung === 'string' ? o.kampung : null, mode: typeof o.mode === 'string' ? o.mode : null }
  } catch {
    return { kampung: null, mode: null }
  }
}

export function simpanTersimpan(userId: string | null, nilai: Tersimpan): void {
  try {
    window.localStorage.setItem(`${KUNCI}:${userId ?? ''}`, JSON.stringify(nilai))
  } catch {
    // penyimpanan tidak tersedia: pilihan hanya berlaku selama halaman terbuka
  }
}

interface BarisKeanggotaan {
  kampung_id: string
  peran: string
  kampung: { nama: string } | { nama: string }[] | null
}

/** Keanggotaan pengguna di semua kampung (RLS hanya menampilkan baris miliknya sendiri). */
export async function ambilKeanggotaan(userId: string): Promise<Keanggotaan[]> {
  const { data, error } = await supabase
    .from('kampung_members')
    .select('kampung_id, peran, kampung:kampung_id(nama)')
    .eq('profile_id', userId)
    .order('created_at', { ascending: true })
  if (error) throw error
  const hasil: Keanggotaan[] = []
  for (const b of (data ?? []) as BarisKeanggotaan[]) {
    if (!adalahPeranKampung(b.peran)) continue
    const k = Array.isArray(b.kampung) ? b.kampung[0] : b.kampung
    hasil.push({ kampungId: b.kampung_id, namaKampung: k?.nama ?? 'Kos', peran: b.peran })
  }
  return hasil
}

async function adaPenghuniAktif(userId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('tenants')
    .select('id', { count: 'exact', head: true })
    .eq('profile_id', userId)
    .eq('status', 'aktif')
  if (error) throw error
  return (count ?? 0) > 0
}

/** Peran, kampung aktif, dan mode tampilan untuk satu pengguna. Dipakai semua fitur supaya sepakat. */
export async function ambilKonteksAkses(userId: string): Promise<KonteksAkses> {
  const [keanggotaan, adalahPenghuni] = await Promise.all([ambilKeanggotaan(userId), adaPenghuniAktif(userId)])
  const simpan = bacaTersimpan(userId)
  const kampungAktif = keanggotaan.find((k) => k.kampungId === simpan.kampung) ?? keanggotaan[0] ?? null
  const mode = tentukanMode(simpan.mode, keanggotaan.length > 0, adalahPenghuni)
  return { keanggotaan, adalahPenghuni, kampungAktif, peran: kampungAktif?.peran ?? null, mode }
}

/** Kampung tempat pengguna boleh membaca data operasional (semua peran kecuali teknisi). */
export function kampungBisaDibaca(ctx: KonteksAkses): Keanggotaan[] {
  return ctx.keanggotaan.filter((k) => boleh(k.peran, 'baca'))
}

// ------------------------------------------------------------------ tim

export interface AnggotaTim {
  id: string
  profileId: string
  peran: PeranKampung
  nama: string
  noHp: string | null
  dibuat: string
}

interface BarisTim {
  id: string
  profile_id: string
  peran: string
  created_at: string
  profil: { nama_lengkap: string; no_hp: string | null } | { nama_lengkap: string; no_hp: string | null }[] | null
}

export async function ambilTim(kampungId: string): Promise<AnggotaTim[]> {
  const { data, error } = await supabase
    .from('kampung_members')
    .select('id, profile_id, peran, created_at, profil:profile_id(nama_lengkap, no_hp)')
    .eq('kampung_id', kampungId)
    .order('created_at', { ascending: true })
  if (error) throw error
  const hasil: AnggotaTim[] = []
  for (const b of (data ?? []) as BarisTim[]) {
    if (!adalahPeranKampung(b.peran)) continue
    const p = Array.isArray(b.profil) ? b.profil[0] : b.profil
    hasil.push({
      id: b.id,
      profileId: b.profile_id,
      peran: b.peran,
      nama: p?.nama_lengkap?.trim() || 'Tanpa nama',
      noHp: p?.no_hp ?? null,
      dibuat: b.created_at,
    })
  }
  return hasil
}

export async function tambahAnggota(kampungId: string, email: string, peran: Exclude<PeranKampung, 'pemilik'>): Promise<void> {
  const { error } = await supabase.rpc('tambah_anggota_tim', { p_kampung: kampungId, p_email: email, p_peran: peran })
  if (error) throw error
}

export async function ubahPeranAnggota(id: string, peran: PeranKampung): Promise<void> {
  const { error } = await supabase.from('kampung_members').update({ peran }).eq('id', id)
  if (error) throw error
}

export async function hapusAnggota(id: string): Promise<void> {
  const { error } = await supabase.from('kampung_members').delete().eq('id', id)
  if (error) throw error
}

// ------------------------------------------------------------------ audit

export const BATAS_AUDIT = 50

interface BarisAuditMentah {
  id: number
  tabel: string
  aksi: string
  baris_id: string | null
  data_lama: Record<string, unknown> | null
  data_baru: Record<string, unknown> | null
  diubah_oleh: string | null
  waktu: string
}

export interface HalamanAudit {
  baris: BarisAudit[]
  adaLagi: boolean
}

/** Log audit terbaru dulu. `sebelumId` = id baris terakhir halaman sebelumnya. */
export async function ambilLogAudit(kampungId: string, tabel: string | null, sebelumId: number | null): Promise<HalamanAudit> {
  let q = supabase
    .from('audit_logs')
    .select('id, tabel, aksi, baris_id, data_lama, data_baru, diubah_oleh, waktu')
    .eq('kampung_id', kampungId)
    .order('id', { ascending: false })
    .limit(BATAS_AUDIT + 1)
  if (tabel) q = q.eq('tabel', tabel)
  if (sebelumId !== null) q = q.lt('id', sebelumId)
  const { data, error } = await q
  if (error) throw error
  const mentah = (data ?? []) as BarisAuditMentah[]
  const baris: BarisAudit[] = mentah.slice(0, BATAS_AUDIT).map((b) => ({
    id: b.id,
    tabel: b.tabel,
    aksi: b.aksi === 'INSERT' || b.aksi === 'DELETE' ? b.aksi : 'UPDATE',
    barisId: b.baris_id,
    dataLama: b.data_lama,
    dataBaru: b.data_baru,
    diubahOleh: b.diubah_oleh,
    waktu: b.waktu,
  }))
  return { baris, adaLagi: mentah.length > BATAS_AUDIT }
}

/** Nama pelaku. Yang tidak boleh dibaca RLS dibiarkan kosong; tampilan memakai cadangan. */
export async function ambilNamaProfil(ids: string[]): Promise<Record<string, string>> {
  const unik = [...new Set(ids)]
  if (unik.length === 0) return {}
  const { data, error } = await supabase.from('profiles').select('id, nama_lengkap').in('id', unik)
  if (error) return {}
  const peta: Record<string, string> = {}
  for (const p of (data ?? []) as { id: string; nama_lengkap: string }[]) {
    if (p.nama_lengkap?.trim()) peta[p.id] = p.nama_lengkap.trim()
  }
  return peta
}
