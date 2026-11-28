import { supabase } from '../../lib/supabase'
import { selisihHari, tanggalWIB } from '../../lib/tanggal'
import type { StatusPenghuni, StatusPerawatan, StatusTagihan } from '../../lib/types'
import { ringkasTagihan } from './hitung'
import type { DataPortal, PengumumanRingkas, PerbaikanSaya, TagihanSaya } from './tipe'

interface BarisPenghuni {
  id: string
  nama: string
  room_id: string | null
  kampung_id: string
  status: StatusPenghuni
}
interface BarisKamar {
  kode: string
  harga_bulanan: number
}
interface BarisKontrak {
  tanggal_selesai: string | null
  harga_bulanan: number
}
interface BarisTagihanDb {
  id: string | null
  periode: string | null
  jumlah: number | null
  dibayar: number | null
  sisa: number | null
  jatuh_tempo: string | null
  status: StatusTagihan | null
  telat: boolean | null
}
interface BarisPengumuman {
  id: string
  judul: string
  isi: string
  created_at: string
}
interface BarisPerbaikanDb {
  id: string
  judul: string
  status: StatusPerawatan
  created_at: string
}

function petaTagihan(r: BarisTagihanDb, hariIni: string): TagihanSaya | null {
  if (!r.id || !r.periode || !r.jatuh_tempo || !r.status) return null
  return {
    id: r.id,
    periode: r.periode.slice(0, 7),
    jumlah: r.jumlah ?? 0,
    dibayar: r.dibayar ?? 0,
    sisa: r.sisa ?? 0,
    jatuhTempo: r.jatuh_tempo,
    status: r.status,
    telat: r.telat ?? false,
    hariKeJatuhTempo: selisihHari(hariIni, r.jatuh_tempo),
  }
}

/**
 * Data portal untuk penghuni aktif. Mengembalikan null bila pengguna bukan penghuni aktif mana pun.
 * Semua tabel dibatasi RLS ke data milik penghuni itu sendiri.
 */
export async function ambilPortal(userId: string): Promise<DataPortal | null> {
  const { data: barisPenghuni, error: errPenghuni } = await supabase
    .from('tenants')
    .select('id, nama, room_id, kampung_id, status')
    .eq('profile_id', userId)
    .order('created_at', { ascending: false })
    .limit(5)
  if (errPenghuni) throw errPenghuni

  const penghuni = ((barisPenghuni ?? []) as BarisPenghuni[]).find((p) => p.status === 'aktif')
  if (!penghuni) return null

  const hariIni = tanggalWIB()

  const ambilKamar = async (): Promise<BarisKamar | null> => {
    if (!penghuni.room_id) return null
    const { data, error } = await supabase
      .from('rooms')
      .select('kode, harga_bulanan')
      .eq('id', penghuni.room_id)
      .maybeSingle()
    if (error) throw error
    return (data as BarisKamar | null) ?? null
  }

  const [kamar, kosRes, kontrakRes, tagihanRes, pengumumanRes, perbaikanRes] = await Promise.all([
    ambilKamar(),
    supabase.from('kampung').select('nama').eq('id', penghuni.kampung_id).maybeSingle(),
    supabase
      .from('leases')
      .select('tanggal_selesai, harga_bulanan')
      .eq('tenant_id', penghuni.id)
      .eq('status', 'aktif')
      .order('tanggal_mulai', { ascending: false })
      .limit(1),
    supabase
      .from('v_tagihan')
      .select('id, periode, jumlah, dibayar, sisa, jatuh_tempo, status, telat')
      .eq('tenant_id', penghuni.id)
      .neq('status', 'dibatalkan')
      .order('jatuh_tempo', { ascending: false })
      .limit(24),
    supabase
      .from('announcements')
      .select('id, judul, isi, created_at')
      .eq('kampung_id', penghuni.kampung_id)
      .order('created_at', { ascending: false })
      .limit(3),
    supabase
      .from('maintenance_requests')
      .select('id, judul, status, created_at')
      .eq('tenant_id', penghuni.id)
      .order('created_at', { ascending: false })
      .limit(3),
  ])
  if (kosRes.error) throw kosRes.error
  if (kontrakRes.error) throw kontrakRes.error
  if (tagihanRes.error) throw tagihanRes.error
  if (pengumumanRes.error) throw pengumumanRes.error
  if (perbaikanRes.error) throw perbaikanRes.error

  const tagihan: TagihanSaya[] = []
  for (const r of (tagihanRes.data ?? []) as BarisTagihanDb[]) {
    const t = petaTagihan(r, hariIni)
    if (t) tagihan.push(t)
  }
  const { totalSisa, jumlahBelumLunas, berikutnya } = ringkasTagihan(tagihan)

  const kontrak = ((kontrakRes.data ?? []) as BarisKontrak[]).at(0)
  const kontrakSelesai = kontrak?.tanggal_selesai ?? null

  const pengumuman: PengumumanRingkas[] = ((pengumumanRes.data ?? []) as BarisPengumuman[]).map((p) => ({
    id: p.id,
    judul: p.judul,
    isi: p.isi,
    dibuat: p.created_at,
  }))
  const perbaikan: PerbaikanSaya[] = ((perbaikanRes.data ?? []) as BarisPerbaikanDb[]).map((r) => ({
    id: r.id,
    judul: r.judul,
    status: r.status,
    dibuat: r.created_at,
  }))

  return {
    kampungId: penghuni.kampung_id,
    namaPenghuni: penghuni.nama,
    namaKos: (kosRes.data?.nama as string | undefined) ?? 'Kos',
    kodeKamar: kamar?.kode ?? null,
    hargaBulanan: kontrak?.harga_bulanan ?? kamar?.harga_bulanan ?? null,
    kontrakSelesai,
    sisaHariKontrak: kontrakSelesai ? selisihHari(hariIni, kontrakSelesai) : null,
    totalSisa,
    jumlahBelumLunas,
    tagihanBerikutnya: berikutnya,
    riwayat: tagihan.slice(0, 3),
    pengumuman,
    perbaikan,
  }
}
