/**
 * Hitungan perawatan murni (tanpa jaringan) supaya mudah diuji: SLA, mesin status, kerusakan berulang,
 * biaya per kamar, dan jadwal preventif. Aturan status/SLA di sini sama dengan trigger database.
 */
import type { KategoriTiket, PeranAset, StatusTiket, Urgensi } from './types'

const JAM = 3_600_000
const HARI = 86_400_000

/** Tenggat SLA (jam sejak tiket dibuat) per urgensi; sama dengan public.sla_jam di database. */
export const SLA_JAM: Record<Urgensi, number> = { darurat: 4, tinggi: 24, sedang: 72, rendah: 168 }

export function hitungBatasWaktu(dibuat: string | Date, urgensi: Urgensi): Date {
  return new Date(new Date(dibuat).getTime() + SLA_JAM[urgensi] * JAM)
}

/** Sisa jam menuju tenggat (dibulatkan ke bawah menuju nol); negatif bila sudah lewat. */
export function sisaJam(batasWaktu: string | Date, sekarang: Date = new Date()): number {
  return Math.trunc((new Date(batasWaktu).getTime() - sekarang.getTime()) / JAM)
}

/** "Sisa 5 jam", "Sisa 2 hari", "Terlambat 3 jam", "Terlambat 1 hari". */
export function labelSisaWaktu(batasWaktu: string | Date, sekarang: Date = new Date()): string {
  const jam = sisaJam(batasWaktu, sekarang)
  const mutlak = Math.abs(jam)
  const satuan = mutlak >= 48 ? `${Math.floor(mutlak / 24)} hari` : `${mutlak} jam`
  return jam >= 0 ? `Sisa ${satuan}` : `Terlambat ${satuan}`
}

const TERBUKA: StatusTiket[] = ['dilaporkan', 'disetujui', 'dijadwalkan', 'dikerjakan', 'menunggu_material']

export function tiketTerbuka(status: StatusTiket): boolean {
  return TERBUKA.includes(status)
}

export interface UntukSla {
  status: StatusTiket
  batas_waktu: string
  selesai_pada: string | null
  updated_at: string
}

/** Sama dengan kolom `terlambat` di view v_tiket_perawatan. */
export function apakahTerlambat(t: UntukSla, sekarang: Date = new Date()): boolean {
  if (t.status === 'ditolak') return false
  const batas = new Date(t.batas_waktu).getTime()
  if (t.status === 'selesai' || t.status === 'diverifikasi') {
    return new Date(t.selesai_pada ?? t.updated_at).getTime() > batas
  }
  return sekarang.getTime() > batas
}

// ------------------------------------------------------------- mesin status

/** Perpindahan status yang sah (sama dengan trigger jaga_ubah_tiket). */
export const TRANSISI: Record<StatusTiket, StatusTiket[]> = {
  dilaporkan: ['disetujui', 'ditolak'],
  disetujui: ['dijadwalkan', 'dikerjakan', 'ditolak'],
  dijadwalkan: ['dikerjakan', 'disetujui'],
  dikerjakan: ['menunggu_material', 'selesai'],
  menunggu_material: ['dikerjakan'],
  selesai: ['diverifikasi', 'dikerjakan'],
  diverifikasi: [],
  ditolak: [],
}

const STATUS_TEKNISI: StatusTiket[] = ['dikerjakan', 'menunggu_material', 'selesai']

/** Status tujuan yang boleh dipilih peran ini dari status sekarang. Penghuni tidak boleh mengubah status. */
export function statusBerikutnya(status: StatusTiket, peran: PeranAset): StatusTiket[] {
  if (peran === 'penghuni') return []
  const semua = TRANSISI[status]
  return peran === 'teknisi' ? semua.filter((s) => STATUS_TEKNISI.includes(s)) : semua
}

// ------------------------------------------------------------------ analisis

export interface TiketAnalisis {
  room_id: string | null
  kode_kamar: string | null
  kategori: KategoriTiket
  status: StatusTiket
  created_at: string
  biaya_aktual: number | null
}

export interface KerusakanBerulang {
  roomId: string
  kodeKamar: string
  kategori: KategoriTiket
  jumlah: number
  terakhir: string
}

/**
 * Kerusakan berulang: kamar + kategori yang sama muncul >= `minimal` kali dalam `hari` hari terakhir.
 * Tiket ditolak tidak dihitung; tiket tanpa kamar (fasilitas umum) dilewati. Urut dari yang paling sering.
 */
export function kerusakanBerulang(
  tiket: TiketAnalisis[],
  opsi: { hari?: number; minimal?: number; sekarang?: Date } = {},
): KerusakanBerulang[] {
  const { hari = 180, minimal = 3, sekarang = new Date() } = opsi
  const batas = sekarang.getTime() - hari * HARI
  const grup = new Map<string, KerusakanBerulang>()
  for (const t of tiket) {
    if (t.status === 'ditolak' || !t.room_id) continue
    const waktu = new Date(t.created_at).getTime()
    if (waktu < batas || waktu > sekarang.getTime()) continue
    const kunci = `${t.room_id}|${t.kategori}`
    const ada = grup.get(kunci)
    if (ada) {
      ada.jumlah += 1
      if (t.created_at > ada.terakhir) ada.terakhir = t.created_at
    } else {
      grup.set(kunci, { roomId: t.room_id, kodeKamar: t.kode_kamar ?? '-', kategori: t.kategori, jumlah: 1, terakhir: t.created_at })
    }
  }
  return [...grup.values()]
    .filter((g) => g.jumlah >= minimal)
    .sort((a, b) => b.jumlah - a.jumlah || (a.terakhir < b.terakhir ? 1 : -1))
}

export interface BiayaKamar {
  roomId: string | null
  kodeKamar: string
  jumlahTiket: number
  jumlahBerbiaya: number
  totalBiaya: number
  rataRata: number
}

/**
 * Biaya perawatan per kamar dari biaya aktual tiket selesai/diverifikasi. `roomId` null = fasilitas umum.
 * Tiket ditolak tidak dihitung sama sekali; tiket belum selesai dihitung di jumlahTiket tapi tidak di biaya.
 */
export function biayaPerKamar(tiket: TiketAnalisis[]): BiayaKamar[] {
  const grup = new Map<string, BiayaKamar>()
  for (const t of tiket) {
    if (t.status === 'ditolak') continue
    const kunci = t.room_id ?? '-'
    let g = grup.get(kunci)
    if (!g) {
      g = { roomId: t.room_id, kodeKamar: t.room_id ? (t.kode_kamar ?? '-') : 'Fasilitas umum', jumlahTiket: 0, jumlahBerbiaya: 0, totalBiaya: 0, rataRata: 0 }
      grup.set(kunci, g)
    }
    g.jumlahTiket += 1
    if ((t.status === 'selesai' || t.status === 'diverifikasi') && t.biaya_aktual !== null) {
      g.jumlahBerbiaya += 1
      g.totalBiaya += t.biaya_aktual
    }
  }
  const hasil = [...grup.values()]
  for (const g of hasil) g.rataRata = g.jumlahBerbiaya > 0 ? Math.round(g.totalBiaya / g.jumlahBerbiaya) : 0
  return hasil.sort((a, b) => b.totalBiaya - a.totalBiaya || b.jumlahTiket - a.jumlahTiket)
}

export interface RingkasSla {
  terbuka: number
  terlambat: number
  selesai: number
  selesaiTepatWaktu: number
  /** 0-100, dibulatkan; null bila belum ada tiket selesai. */
  persenTepatWaktu: number | null
}

export function ringkasSla(tiket: (UntukSla & { terlambat?: boolean })[], sekarang: Date = new Date()): RingkasSla {
  let terbuka = 0
  let terlambat = 0
  let selesai = 0
  let tepat = 0
  for (const t of tiket) {
    if (t.status === 'ditolak') continue
    const lewat = apakahTerlambat(t, sekarang)
    if (tiketTerbuka(t.status)) {
      terbuka += 1
      if (lewat) terlambat += 1
    } else {
      selesai += 1
      if (!lewat) tepat += 1
    }
  }
  return { terbuka, terlambat, selesai, selesaiTepatWaktu: tepat, persenTepatWaktu: selesai > 0 ? Math.round((tepat / selesai) * 100) : null }
}

// ------------------------------------------------------------------ preventif

function keMs(tanggal: string): number {
  const [t, b, h] = tanggal.split('-').map(Number)
  return Date.UTC(t, b - 1, h)
}

/** Tambah `hari` ke tanggal YYYY-MM-DD, hasil YYYY-MM-DD (aritmetika UTC, tanpa pergeseran zona waktu). */
export function tambahHari(tanggal: string, hari: number): string {
  return new Date(keMs(tanggal) + hari * HARI).toISOString().slice(0, 10)
}

export type StatusJadwal = 'terlambat' | 'segera' | 'mendatang'

/** Jadwal preventif: terlambat bila sudah lewat, segera bila dalam `ambangHari` hari ke depan (inklusif hari ini). */
export function statusJadwal(berikutnya: string, hariIni: string, ambangHari = 7): { status: StatusJadwal; selisihHari: number } {
  const selisihHari = Math.round((keMs(berikutnya) - keMs(hariIni)) / HARI)
  if (selisihHari < 0) return { status: 'terlambat', selisihHari }
  return { status: selisihHari <= ambangHari ? 'segera' : 'mendatang', selisihHari }
}
