import { pesanError } from '../../lib/errors'
import { supabase } from '../../lib/supabase'
import { ambilKonteksAkses } from '../akses'
import type { Kampung, Lease, Room, StatusKamar, Tenant } from '../../lib/types'

/** Error dengan pesan bahasa Indonesia yang aman ditampilkan langsung ke pengguna. */
export class KosError extends Error {}

/** Ubah error apa pun menjadi pesan ramah. */
export function pesanKos(err: unknown): string {
  if (err instanceof KosError) return err.message
  if (err && typeof err === 'object' && 'code' in err) {
    const kode = String((err as { code: unknown }).code)
    if (kode === '23505') return 'Data yang sama sudah ada (misalnya nomor kamar kembar).'
    if (kode === '23503') return 'Data ini masih dipakai data lain, jadi belum bisa diubah atau dihapus.'
    if (kode === '42501') return 'Kamu tidak punya izin untuk tindakan ini.'
  }
  return pesanError(err)
}

// ---------------------------------------------------------------------------
// Kampung (kos)
// ---------------------------------------------------------------------------

/**
 * Kos aktif pengguna (dibatasi RLS). Mengikuti kos yang dipilih di pemilih kos; bila belum punya
 * keanggotaan, jatuh ke kos pertama yang terlihat (null berarti belum punya kos).
 */
export async function ambilKampungKos(): Promise<Kampung | null> {
  const { data: sesi } = await supabase.auth.getSession()
  const userId = sesi.session?.user.id
  const aktif = userId ? (await ambilKonteksAkses(userId)).kampungAktif : null

  let q = supabase.from('kampung').select('*').eq('type', 'kos')
  if (aktif) q = q.eq('id', aktif.kampungId)
  const { data, error } = await q.order('created_at', { ascending: true }).limit(1)
  if (error) throw error
  const baris = (data ?? []) as Kampung[]
  return baris[0] ?? null
}

export interface InputKampung {
  nama: string
  alamat: string | null
  kota: string | null
}

export async function buatKampungKos(ownerId: string, input: InputKampung): Promise<Kampung> {
  const { data, error } = await supabase
    .from('kampung')
    .insert({ owner_id: ownerId, type: 'kos', ...input })
    .select('*')
    .single()
  if (error) throw error
  return data as Kampung
}

// ---------------------------------------------------------------------------
// Kamar
// ---------------------------------------------------------------------------

export interface InputKamar {
  kode: string
  lantai: number | null
  harga_bulanan: number
  fasilitas: string | null
  status: StatusKamar
}

export async function ambilKamar(kampungId: string): Promise<Room[]> {
  const { data, error } = await supabase.from('rooms').select('*').eq('kampung_id', kampungId)
  if (error) throw error
  return ((data ?? []) as Room[]).sort((a, b) => a.kode.localeCompare(b.kode, 'id', { numeric: true }))
}

export async function buatKamar(kampungId: string, input: InputKamar): Promise<Room> {
  const { data, error } = await supabase
    .from('rooms')
    .insert({ kampung_id: kampungId, ...input })
    .select('*')
    .single()
  if (error) throw error
  return data as Room
}

export async function ubahKamar(id: string, input: InputKamar): Promise<void> {
  const { error } = await supabase.from('rooms').update(input).eq('id', id)
  if (error) throw error
}

export async function hapusKamar(kamar: Room): Promise<void> {
  if (kamar.status === 'terisi') {
    throw new KosError('Kamar sedang terisi. Check-out penghuninya dulu sebelum menghapus kamar.')
  }
  const { count, error: eCek } = await supabase
    .from('leases')
    .select('id', { count: 'exact', head: true })
    .eq('room_id', kamar.id)
    .eq('status', 'aktif')
  if (eCek) throw eCek
  if ((count ?? 0) > 0) {
    throw new KosError('Kamar masih punya kontrak aktif. Check-out penghuninya dulu.')
  }
  const { error } = await supabase.from('rooms').delete().eq('id', kamar.id)
  if (error) {
    if ((error as { code?: string }).code === '23503') {
      throw new KosError('Kamar ini punya riwayat kontrak atau tagihan sehingga tidak bisa dihapus. Tandai sebagai perawatan saja.')
    }
    throw error
  }
}

/** Tandai/akhiri perawatan. Kamar terisi tidak boleh diubah lewat sini. */
export async function aturPerawatan(kamar: Room, perawatan: boolean): Promise<void> {
  if (kamar.status === 'terisi') {
    throw new KosError('Kamar sedang terisi. Check-out penghuninya dulu.')
  }
  const { error } = await supabase
    .from('rooms')
    .update({ status: perawatan ? 'perawatan' : 'kosong' })
    .eq('id', kamar.id)
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Penghuni & kontrak
// ---------------------------------------------------------------------------

export interface InputPenghuni {
  nama: string
  no_hp: string | null
}

export async function ambilPenghuni(kampungId: string): Promise<Tenant[]> {
  const { data, error } = await supabase
    .from('tenants')
    .select('*')
    .eq('kampung_id', kampungId)
    .order('nama', { ascending: true })
  if (error) throw error
  return (data ?? []) as Tenant[]
}

export async function ambilKontrak(kampungId: string): Promise<Lease[]> {
  const { data, error } = await supabase
    .from('leases')
    .select('*')
    .eq('kampung_id', kampungId)
    .order('tanggal_mulai', { ascending: false })
  if (error) throw error
  return (data ?? []) as Lease[]
}

export async function buatPenghuni(kampungId: string, input: InputPenghuni): Promise<Tenant> {
  const { data, error } = await supabase
    .from('tenants')
    .insert({ kampung_id: kampungId, status: 'aktif', ...input })
    .select('*')
    .single()
  if (error) throw error
  return data as Tenant
}

export async function ubahPenghuni(id: string, input: InputPenghuni): Promise<void> {
  const { error } = await supabase.from('tenants').update(input).eq('id', id)
  if (error) throw error
}

export async function hapusPenghuni(penghuni: Tenant): Promise<void> {
  if (penghuni.status === 'aktif' && penghuni.room_id) {
    throw new KosError('Penghuni masih menempati kamar. Check-out dulu sebelum menghapus.')
  }
  const { error } = await supabase.from('tenants').delete().eq('id', penghuni.id)
  if (error) {
    if ((error as { code?: string }).code === '23503') {
      throw new KosError('Penghuni ini punya riwayat kontrak sehingga datanya tidak bisa dihapus. Cukup biarkan berstatus keluar.')
    }
    throw error
  }
}

export interface InputUbahKontrak {
  tanggal_mulai: string
  tanggal_selesai: string | null
  harga_bulanan: number
  deposit: number
}

export async function ubahKontrak(id: string, input: InputUbahKontrak): Promise<void> {
  const { error } = await supabase.from('leases').update(input).eq('id', id)
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Check-in / check-out
// ---------------------------------------------------------------------------
// Skema database tidak punya fungsi transaksi untuk ini, jadi langkah dijalankan
// berurutan dan dibatalkan sebisanya bila ada yang gagal (kamar diklaim lebih dulu
// secara atomik agar tidak ada dua check-in ke kamar yang sama).

export interface InputCheckIn {
  kampungId: string
  roomId: string
  /** Penghuni yang sudah ada. Kosongkan bila memakai tenantBaru. */
  tenantId?: string
  tenantBaru?: InputPenghuni
  tanggalMulai: string
  tanggalSelesai: string | null
  hargaBulanan: number
  deposit: number
}

export async function checkIn(input: InputCheckIn): Promise<void> {
  const { kampungId, roomId } = input
  if (!input.tenantId && !input.tenantBaru) {
    throw new KosError('Pilih penghuni atau isi data penghuni baru.')
  }

  if (input.tenantId) {
    const { data, error } = await supabase
      .from('tenants')
      .select('status, room_id')
      .eq('id', input.tenantId)
      .eq('kampung_id', kampungId)
      .single()
    if (error) throw error
    const t = data as Pick<Tenant, 'status' | 'room_id'>
    if (t.status === 'aktif' && t.room_id) {
      throw new KosError('Penghuni ini masih tercatat di kamar lain. Check-out dulu.')
    }
  }

  const klaim = await supabase
    .from('rooms')
    .update({ status: 'terisi' })
    .eq('id', roomId)
    .eq('kampung_id', kampungId)
    .eq('status', 'kosong')
    .select('id')
  if (klaim.error) throw klaim.error
  if (!klaim.data || klaim.data.length === 0) {
    throw new KosError('Kamar sudah tidak kosong. Muat ulang lalu pilih kamar lain.')
  }

  let tenantBaruId: string | null = null
  let leaseId: string | null = null
  try {
    let tenantId = input.tenantId ?? null
    if (!tenantId && input.tenantBaru) {
      const baru = await buatPenghuni(kampungId, input.tenantBaru)
      tenantId = baru.id
      tenantBaruId = baru.id
    }
    if (!tenantId) throw new KosError('Data penghuni tidak lengkap.')

    const { data: lease, error: eLease } = await supabase
      .from('leases')
      .insert({
        kampung_id: kampungId,
        tenant_id: tenantId,
        room_id: roomId,
        tanggal_mulai: input.tanggalMulai,
        tanggal_selesai: input.tanggalSelesai,
        harga_bulanan: input.hargaBulanan,
        deposit: input.deposit,
        status: 'aktif',
      })
      .select('id')
      .single()
    if (eLease) throw eLease
    leaseId = (lease as { id: string }).id

    const { error: eTenant } = await supabase
      .from('tenants')
      .update({ room_id: roomId, status: 'aktif' })
      .eq('id', tenantId)
    if (eTenant) throw eTenant
  } catch (err) {
    if (leaseId) await supabase.from('leases').delete().eq('id', leaseId)
    if (tenantBaruId) await supabase.from('tenants').delete().eq('id', tenantBaruId)
    await supabase.from('rooms').update({ status: 'kosong' }).eq('id', roomId)
    throw err
  }
}

export interface InputCheckOut {
  leaseId: string
  tenantId: string
  roomId: string
  tanggalKeluar: string
}

export async function checkOut(input: InputCheckOut): Promise<void> {
  const { error: eLease } = await supabase
    .from('leases')
    .update({ status: 'selesai', tanggal_selesai: input.tanggalKeluar })
    .eq('id', input.leaseId)
  if (eLease) throw eLease

  const { error: eTenant } = await supabase
    .from('tenants')
    .update({ room_id: null, status: 'keluar' })
    .eq('id', input.tenantId)
  if (eTenant) throw eTenant

  const { error: eRoom } = await supabase
    .from('rooms')
    .update({ status: 'kosong' })
    .eq('id', input.roomId)
  if (eRoom) throw eRoom
}

/** Jumlah tagihan (milik modul tagihan) yang belum lunas untuk sebuah kontrak. Hanya baca. */
export async function hitungTagihanBelumLunas(leaseId: string): Promise<number> {
  const { count, error } = await supabase
    .from('invoices')
    .select('id', { count: 'exact', head: true })
    .eq('lease_id', leaseId)
    .in('status', ['belum_bayar', 'sebagian'])
  if (error) return 0
  return count ?? 0
}
