import { supabase } from '../../lib/supabase'
import type {
  StatusKamar,
  StatusKontrak,
  StatusPenghuni,
  StatusPerawatan,
  StatusTagihan,
} from '../../lib/types'
import type {
  DataGame,
  EventXp,
  KampungGame,
  KamarGame,
  KontrakGame,
  PembayaranGame,
  PenghuniGame,
  PerawatanGame,
  TagihanGame,
} from './tipe'
import type { BarisXpBaru } from './xp-sinkron'

// Semua fungsi di sini hanya MEMBACA data kos/tagihan/perawatan (milik fitur lain).
// Satu-satunya tulisan adalah `simpanXp` ke tabel xp_events.

const MAKS_XP = 5000
const UKURAN_PAKET = 200

interface BarisKampung {
  id: string
  nama: string
  owner_id: string
}

interface BarisTagihan {
  id: string | null
  tenant_id: string | null
  periode: string | null
  jumlah: number | null
  jatuh_tempo: string | null
  status: StatusTagihan | null
  telat: boolean | null
}

/** Kos pertama (tertua) yang bisa dilihat pengguna, dibatasi RLS. */
export async function ambilKampungGame(userId: string): Promise<KampungGame | null> {
  const { data, error } = await supabase
    .from('kampung')
    .select('id, nama, owner_id')
    .eq('type', 'kos')
    .order('created_at', { ascending: true })
    .limit(1)
  if (error) throw error
  const k = ((data ?? []) as BarisKampung[])[0]
  if (!k) return null
  return { id: k.id, nama: k.nama, ownerId: k.owner_id, pemilik: k.owner_id === userId }
}

/** Log XP kos ini, terbaru dulu. */
export async function ambilXp(kampungId: string): Promise<EventXp[]> {
  const { data, error } = await supabase
    .from('xp_events')
    .select('id, sumber, poin, keterangan, ref_id, created_at')
    .eq('kampung_id', kampungId)
    .order('created_at', { ascending: false })
    .limit(MAKS_XP)
  if (error) throw error
  return (data ?? []) as EventXp[]
}

/** Semua data nyata yang dibutuhkan lapisan game, diambil paralel. */
export async function ambilDataGame(kampung: KampungGame): Promise<DataGame> {
  const kid = kampung.id
  const [kamarRes, penghuniRes, kontrakRes, tagihanRes, bayarRes, perawatanRes, xp] = await Promise.all([
    supabase.from('rooms').select('id, kode, status').eq('kampung_id', kid),
    supabase.from('tenants').select('id, nama, status, room_id').eq('kampung_id', kid),
    supabase.from('leases').select('id, status').eq('kampung_id', kid),
    supabase
      .from('v_tagihan')
      .select('id, tenant_id, periode, jumlah, jatuh_tempo, status, telat')
      .eq('kampung_id', kid)
      .neq('status', 'dibatalkan'),
    supabase
      .from('payments')
      .select('invoice_id, jumlah, dibayar_pada')
      .eq('kampung_id', kid)
      .order('dibayar_pada', { ascending: true })
      .limit(MAKS_XP),
    supabase.from('maintenance_requests').select('id, judul, status, selesai_pada').eq('kampung_id', kid),
    ambilXp(kid),
  ])
  if (kamarRes.error) throw kamarRes.error
  if (penghuniRes.error) throw penghuniRes.error
  if (kontrakRes.error) throw kontrakRes.error
  if (tagihanRes.error) throw tagihanRes.error
  if (bayarRes.error) throw bayarRes.error
  if (perawatanRes.error) throw perawatanRes.error

  const kamar = ((kamarRes.data ?? []) as { id: string; kode: string; status: StatusKamar }[]).map(
    (r): KamarGame => ({ id: r.id, kode: r.kode, status: r.status }),
  )
  const penghuni = (
    (penghuniRes.data ?? []) as { id: string; nama: string; status: StatusPenghuni; room_id: string | null }[]
  ).map((r): PenghuniGame => ({ id: r.id, nama: r.nama, status: r.status, roomId: r.room_id }))
  const kontrak = ((kontrakRes.data ?? []) as { id: string; status: StatusKontrak }[]).map(
    (r): KontrakGame => ({ id: r.id, status: r.status }),
  )

  const tagihan: TagihanGame[] = []
  for (const r of (tagihanRes.data ?? []) as BarisTagihan[]) {
    if (!r.id || !r.tenant_id || !r.periode || !r.jatuh_tempo || !r.status) continue
    tagihan.push({
      id: r.id,
      tenantId: r.tenant_id,
      periode: r.periode,
      jumlah: r.jumlah ?? 0,
      jatuhTempo: r.jatuh_tempo,
      status: r.status,
      telat: r.telat ?? false,
    })
  }

  const pembayaran = (
    (bayarRes.data ?? []) as { invoice_id: string; jumlah: number; dibayar_pada: string }[]
  ).map((r): PembayaranGame => ({ invoiceId: r.invoice_id, jumlah: r.jumlah, dibayarPada: r.dibayar_pada }))

  const perawatan = (
    (perawatanRes.data ?? []) as {
      id: string
      judul: string
      status: StatusPerawatan
      selesai_pada: string | null
    }[]
  ).map((r): PerawatanGame => ({ id: r.id, judul: r.judul, status: r.status, selesaiPada: r.selesai_pada }))

  return { kampung, kamar, penghuni, kontrak, tagihan, pembayaran, perawatan, xp }
}

/** Tulis kejadian XP baru ke xp_events (RLS: hanya pemilik kos). */
export async function simpanXp(baris: BarisXpBaru[]): Promise<void> {
  for (let i = 0; i < baris.length; i += UKURAN_PAKET) {
    const { error } = await supabase.from('xp_events').insert(baris.slice(i, i + UKURAN_PAKET))
    if (error) throw error
  }
}
