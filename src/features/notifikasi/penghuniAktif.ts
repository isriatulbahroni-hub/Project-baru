import { supabase } from '../../lib/supabase'

export interface PenghuniAktif {
  id: string
  nama: string
  room_id: string | null
  kodeKamar: string | null
}

/** Daftar penghuni aktif, dipakai pemilik untuk mencatat laporan perbaikan atas nama penghuni. */
export async function ambilPenghuniAktif(kampungId: string): Promise<PenghuniAktif[]> {
  const [penghuni, kamar] = await Promise.all([
    supabase.from('tenants').select('id, nama, room_id').eq('kampung_id', kampungId).eq('status', 'aktif').order('nama'),
    supabase.from('rooms').select('id, kode').eq('kampung_id', kampungId),
  ])
  if (penghuni.error) throw penghuni.error
  if (kamar.error) throw kamar.error

  const kode = new Map((kamar.data as { id: string; kode: string }[]).map((r) => [r.id, r.kode]))
  return (penghuni.data as { id: string; nama: string; room_id: string | null }[]).map((p) => ({
    id: p.id,
    nama: p.nama,
    room_id: p.room_id,
    kodeKamar: p.room_id ? (kode.get(p.room_id) ?? null) : null,
  }))
}
