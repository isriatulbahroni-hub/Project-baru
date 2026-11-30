import { supabase } from '../../lib/supabase'
import { ambilKonteksAkses, boleh } from '../akses'
import type { Announcement, PrioritasPerawatan, StatusPerawatan } from '../../lib/types'
import type { KonteksNotifikasi, LaporanPerbaikan, PenghuniPengingat } from './tipe'

interface BarisKampung {
  id: string
  nama: string
}
interface BarisTenant {
  id: string
  kampung_id: string
  room_id: string | null
}
interface BarisTenantNama {
  id: string
  nama: string
  no_hp: string | null
  room_id: string | null
}
interface BarisRoom {
  id: string
  kode: string
}
interface BarisTagihan {
  id: string
  tenant_id: string
  periode: string
  jumlah: number
  sisa: number
  jatuh_tempo: string
  telat: boolean
}

/**
 * Peran ditentukan dari data (sesuai RLS), bukan dari label `profiles.peran`:
 * pemilik = punya kampung; penghuni = tertaut ke baris `tenants` aktif.
 */
export async function ambilKonteks(userId: string): Promise<KonteksNotifikasi | null> {
  // Pengelola, staf, dan auditor memakai tampilan pengelola (RLS yang membatasi apa yang bisa ditulis);
  // teknisi dan mode penghuni jatuh ke jalur penghuni di bawah.
  const akses = await ambilKonteksAkses(userId)
  if (akses.mode === 'kelola' && akses.kampungAktif && boleh(akses.peran, 'baca')) {
    const k = akses.kampungAktif
    return { peran: 'pemilik', kampungId: k.kampungId, namaKampung: k.namaKampung, tenantId: null, roomId: null }
  }

  const tinggal = await supabase
    .from('tenants')
    .select('id, kampung_id, room_id')
    .eq('profile_id', userId)
    .eq('status', 'aktif')
    .order('created_at')
    .limit(1)
    .maybeSingle()
  if (tinggal.error) throw tinggal.error
  if (!tinggal.data) return null
  const t = tinggal.data as BarisTenant

  const kampung = await supabase.from('kampung').select('id, nama').eq('id', t.kampung_id).maybeSingle()
  if (kampung.error) throw kampung.error
  const k = kampung.data as BarisKampung | null
  return { peran: 'penghuni', kampungId: t.kampung_id, namaKampung: k?.nama ?? 'Kos', tenantId: t.id, roomId: t.room_id }
}

// ---------------------------------------------------------------- pengingat

/** Penghuni aktif beserta tagihan yang belum lunas, siap dipakai untuk pengingat. */
export async function ambilPenghuniPengingat(kampungId: string): Promise<PenghuniPengingat[]> {
  const [tagihan, penghuni, kamar] = await Promise.all([
    supabase
      .from('v_tagihan')
      .select('id, tenant_id, periode, jumlah, sisa, jatuh_tempo, telat')
      .eq('kampung_id', kampungId)
      .in('status', ['belum_bayar', 'sebagian'])
      .order('jatuh_tempo'),
    supabase.from('tenants').select('id, nama, no_hp, room_id').eq('kampung_id', kampungId).eq('status', 'aktif').order('nama'),
    supabase.from('rooms').select('id, kode').eq('kampung_id', kampungId),
  ])
  if (tagihan.error) throw tagihan.error
  if (penghuni.error) throw penghuni.error
  if (kamar.error) throw kamar.error

  const kodeKamar = new Map((kamar.data as BarisRoom[]).map((r) => [r.id, r.kode]))
  const daftarTagihan = tagihan.data as BarisTagihan[]

  return (penghuni.data as BarisTenantNama[]).map((p) => {
    const kode = p.room_id ? (kodeKamar.get(p.room_id) ?? null) : null
    return {
      tenantId: p.id,
      nama: p.nama,
      noHp: p.no_hp,
      kodeKamar: kode,
      tagihan: daftarTagihan
        .filter((t) => t.tenant_id === p.id)
        .map((t) => ({
          invoiceId: t.id,
          tenantId: p.id,
          namaPenghuni: p.nama,
          kodeKamar: kode,
          periode: t.periode,
          jumlah: t.jumlah,
          sisa: t.sisa,
          jatuhTempo: t.jatuh_tempo,
          telat: t.telat,
        })),
    }
  })
}

// --------------------------------------------------------------- pengumuman

export async function ambilPengumuman(kampungId: string): Promise<Announcement[]> {
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .eq('kampung_id', kampungId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data as Announcement[]
}

export async function buatPengumuman(i: { kampungId: string; authorId: string; judul: string; isi: string }): Promise<void> {
  const { error } = await supabase
    .from('announcements')
    .insert({ kampung_id: i.kampungId, author_id: i.authorId, judul: i.judul, isi: i.isi })
  if (error) throw error
}

export async function hapusPengumuman(id: string): Promise<void> {
  const { error } = await supabase.from('announcements').delete().eq('id', id)
  if (error) throw error
}

// ----------------------------------------------------------------- perbaikan

/** Pemilik melihat semua laporan kampungnya; penghuni hanya miliknya (dibatasi RLS). */
export async function ambilLaporan(kampungId: string): Promise<LaporanPerbaikan[]> {
  const [laporan, penghuni, kamar] = await Promise.all([
    supabase
      .from('maintenance_requests')
      .select('*')
      .eq('kampung_id', kampungId)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase.from('tenants').select('id, nama').eq('kampung_id', kampungId),
    supabase.from('rooms').select('id, kode').eq('kampung_id', kampungId),
  ])
  if (laporan.error) throw laporan.error
  if (penghuni.error) throw penghuni.error
  if (kamar.error) throw kamar.error

  const nama = new Map((penghuni.data as { id: string; nama: string }[]).map((p) => [p.id, p.nama]))
  const kode = new Map((kamar.data as BarisRoom[]).map((r) => [r.id, r.kode]))
  return (laporan.data as Omit<LaporanPerbaikan, 'namaPenghuni' | 'kodeKamar'>[]).map((l) => ({
    ...l,
    namaPenghuni: nama.get(l.tenant_id) ?? 'Penghuni',
    kodeKamar: l.room_id ? (kode.get(l.room_id) ?? null) : null,
  }))
}

export async function buatLaporan(i: {
  kampungId: string
  tenantId: string
  roomId: string | null
  judul: string
  deskripsi: string
  prioritas: PrioritasPerawatan
}): Promise<void> {
  const { error } = await supabase.from('maintenance_requests').insert({
    kampung_id: i.kampungId,
    tenant_id: i.tenantId,
    room_id: i.roomId,
    judul: i.judul,
    deskripsi: i.deskripsi || null,
    prioritas: i.prioritas,
    status: 'baru',
  })
  if (error) throw error
}

export async function ubahStatusLaporan(id: string, status: StatusPerawatan): Promise<void> {
  const { error } = await supabase
    .from('maintenance_requests')
    .update({ status, selesai_pada: status === 'selesai' ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) throw error
}
