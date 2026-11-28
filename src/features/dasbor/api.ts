import { supabase } from '../../lib/supabase'
import type { PrioritasPerawatan, StatusKamar, StatusPenghuni, StatusPerawatan } from '../../lib/types'
import { ringkasKamar, susunTren } from './hitung'
import { awalBulanIso, geserBulan, selisihHari, tambahHari, tanggalWIB } from './tanggal'
import type { BarisKontrak, BarisPerbaikan, BarisTelat, DataDasbor } from './tipe'

interface BarisKamar {
  id: string
  kode: string
  status: StatusKamar
}
interface BarisPenghuni {
  id: string
  nama: string
  no_hp: string | null
  room_id: string | null
  status: StatusPenghuni
}
interface BarisTagihan {
  id: string | null
  tenant_id: string | null
  periode?: string | null
  jumlah: number | null
  dibayar: number | null
  sisa: number | null
  jatuh_tempo: string | null
}
interface BarisBayar {
  jumlah: number
  dibayar_pada: string
}
interface BarisKontrakDb {
  id: string
  tenant_id: string
  room_id: string
  tanggal_selesai: string | null
}
interface BarisPerbaikanDb {
  id: string
  judul: string
  room_id: string | null
  prioritas: PrioritasPerawatan
  status: StatusPerawatan
}

const UKURAN_HALAMAN = 1000
const MAKS_TELAT_DITAMPILKAN = 5
const MAKS_PERBAIKAN_DITAMPILKAN = 3
const HARI_KONTRAK_BERAKHIR = 30

/** PostgREST membatasi 1000 baris per permintaan; ambil semua halaman supaya jumlah tidak terpotong diam-diam. */
async function semuaHalaman<T>(
  ambil: (dari: number, sampai: number) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<T[]> {
  const hasil: T[] = []
  for (let dari = 0; ; dari += UKURAN_HALAMAN) {
    const { data, error } = await ambil(dari, dari + UKURAN_HALAMAN - 1)
    if (error) throw error
    const baris = (data ?? []) as T[]
    hasil.push(...baris)
    if (baris.length < UKURAN_HALAMAN) break
  }
  return hasil
}

/** Kos milik pengguna (pemilik). Memilih kampung dari profil bila itu miliknya, kalau tidak kos tertua. */
async function cariKosPemilik(userId: string): Promise<{ id: string; nama: string } | null> {
  const [profilRes, milikRes] = await Promise.all([
    supabase.from('profiles').select('kampung_id').eq('id', userId).maybeSingle(),
    supabase
      .from('kampung')
      .select('id, nama')
      .eq('owner_id', userId)
      .order('created_at', { ascending: true })
      .limit(10),
  ])
  if (profilRes.error) throw profilRes.error
  if (milikRes.error) throw milikRes.error

  const milik = (milikRes.data ?? []) as { id: string; nama: string }[]
  if (milik.length === 0) return null
  const pilihanProfil = (profilRes.data?.kampung_id as string | null | undefined) ?? null
  return milik.find((k) => k.id === pilihanProfil) ?? milik[0]
}

/** Data dasbor pemilik. Mengembalikan null bila pengguna bukan pemilik kos mana pun. */
export async function ambilDasbor(userId: string): Promise<DataDasbor | null> {
  const kos = await cariKosPemilik(userId)
  if (!kos) return null

  const hariIni = tanggalWIB()
  const bulan = hariIni.slice(0, 7)
  const awalTren = awalBulanIso(geserBulan(bulan, -5))
  const batasKontrak = tambahHari(hariIni, HARI_KONTRAK_BERAKHIR)

  const [kamarRes, penghuniRes, telat, tagihanBulanIni, pembayaran, kontrakRes, perbaikanRes] = await Promise.all([
    supabase.from('rooms').select('id, kode, status').eq('kampung_id', kos.id),
    supabase.from('tenants').select('id, nama, no_hp, room_id, status').eq('kampung_id', kos.id),
    semuaHalaman<BarisTagihan>((dari, sampai) =>
      supabase
        .from('v_tagihan')
        .select('id, tenant_id, periode, jumlah, dibayar, sisa, jatuh_tempo')
        .eq('kampung_id', kos.id)
        .eq('telat', true)
        .order('jatuh_tempo', { ascending: true })
        .order('id', { ascending: true })
        .range(dari, sampai),
    ),
    semuaHalaman<BarisTagihan>((dari, sampai) =>
      supabase
        .from('v_tagihan')
        .select('id, tenant_id, jumlah, dibayar, sisa, jatuh_tempo')
        .eq('kampung_id', kos.id)
        .eq('periode', `${bulan}-01`)
        .neq('status', 'dibatalkan')
        .order('id', { ascending: true })
        .range(dari, sampai),
    ),
    semuaHalaman<BarisBayar>((dari, sampai) =>
      supabase
        .from('payments')
        .select('jumlah, dibayar_pada')
        .eq('kampung_id', kos.id)
        .gte('dibayar_pada', awalTren)
        .order('dibayar_pada', { ascending: true })
        .order('id', { ascending: true })
        .range(dari, sampai),
    ),
    supabase
      .from('leases')
      .select('id, tenant_id, room_id, tanggal_selesai')
      .eq('kampung_id', kos.id)
      .eq('status', 'aktif')
      .gte('tanggal_selesai', hariIni)
      .lte('tanggal_selesai', batasKontrak)
      .order('tanggal_selesai', { ascending: true })
      .limit(5),
    supabase
      .from('maintenance_requests')
      .select('id, judul, room_id, prioritas, status')
      .eq('kampung_id', kos.id)
      .in('status', ['baru', 'diproses'])
      .order('created_at', { ascending: false })
      .limit(200),
  ])
  if (kamarRes.error) throw kamarRes.error
  if (penghuniRes.error) throw penghuniRes.error
  if (kontrakRes.error) throw kontrakRes.error
  if (perbaikanRes.error) throw perbaikanRes.error

  const kamar = (kamarRes.data ?? []) as BarisKamar[]
  const penghuni = (penghuniRes.data ?? []) as BarisPenghuni[]

  const kodeKamar = new Map<string, string>(kamar.map((k) => [k.id, k.kode]))
  const dataPenghuni = new Map<string, { nama: string; hp: string | null; kode: string | null }>(
    penghuni.map((p) => [
      p.id,
      { nama: p.nama, hp: p.no_hp, kode: p.room_id ? (kodeKamar.get(p.room_id) ?? null) : null },
    ]),
  )

  const tunggakanTotal = telat.reduce((jumlah, t) => jumlah + (t.sisa ?? 0), 0)
  const daftarTelat: BarisTelat[] = []
  for (const t of telat) {
    if (daftarTelat.length >= MAKS_TELAT_DITAMPILKAN) break
    if (!t.id || !t.jatuh_tempo) continue
    const p = t.tenant_id ? dataPenghuni.get(t.tenant_id) : undefined
    daftarTelat.push({
      id: t.id,
      namaPenghuni: p?.nama ?? 'Penghuni',
      noHp: p?.hp ?? null,
      kodeKamar: p?.kode ?? null,
      periode: (t.periode ?? t.jatuh_tempo).slice(0, 7),
      sisa: t.sisa ?? 0,
      jatuhTempo: t.jatuh_tempo,
      hariTelat: Math.max(0, selisihHari(t.jatuh_tempo, hariIni)),
    })
  }

  const kontrakBerakhir: BarisKontrak[] = []
  for (const k of (kontrakRes.data ?? []) as BarisKontrakDb[]) {
    if (!k.tanggal_selesai) continue
    kontrakBerakhir.push({
      id: k.id,
      namaPenghuni: dataPenghuni.get(k.tenant_id)?.nama ?? 'Penghuni',
      kodeKamar: kodeKamar.get(k.room_id) ?? null,
      tanggalSelesai: k.tanggal_selesai,
      sisaHari: Math.max(0, selisihHari(hariIni, k.tanggal_selesai)),
    })
  }

  const perbaikanTerbuka = (perbaikanRes.data ?? []) as BarisPerbaikanDb[]
  const perbaikan: BarisPerbaikan[] = perbaikanTerbuka.slice(0, MAKS_PERBAIKAN_DITAMPILKAN).map((r) => ({
    id: r.id,
    judul: r.judul,
    kodeKamar: r.room_id ? (kodeKamar.get(r.room_id) ?? null) : null,
    prioritas: r.prioritas,
    status: r.status,
  }))

  return {
    namaKos: kos.nama,
    kamar: ringkasKamar(kamar.map((k) => k.status)),
    penghuniAktif: penghuni.filter((p) => p.status === 'aktif').length,
    bulan,
    ditagihBulanIni: tagihanBulanIni.reduce((jumlah, t) => jumlah + (t.jumlah ?? 0), 0),
    terkumpulBulanIni: tagihanBulanIni.reduce((jumlah, t) => jumlah + (t.dibayar ?? 0), 0),
    tunggakanTotal,
    jumlahTelat: telat.length,
    telat: daftarTelat,
    tren: susunTren(pembayaran, bulan, 6),
    kontrakBerakhir,
    jumlahPerbaikanTerbuka: perbaikanTerbuka.length,
    perbaikan,
  }
}
