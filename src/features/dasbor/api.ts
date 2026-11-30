import { supabase } from '../../lib/supabase'
import { ambilKonteksAkses, kampungBisaDibaca } from '../akses'
import type { PrioritasPerawatan, StatusPerawatan } from '../../lib/types'
import type { BarisAktivitas, Properti, RingkasanDasbor } from './tipe'

/**
 * Properti yang boleh dibaca pengguna lewat keanggotaannya (pemilik, pengelola, staf, auditor).
 * Kosong bila ia hanya penghuni, teknisi, atau sedang memakai mode penghuni.
 */
export async function ambilProperti(userId: string): Promise<Properti[]> {
  const ctx = await ambilKonteksAkses(userId)
  if (ctx.mode !== 'kelola') return []
  return kampungBisaDibaca(ctx).map((k) => ({ id: k.kampungId, nama: k.namaKampung }))
}

// Bentuk mentah JSON dari fungsi SQL public.ringkasan_dasbor (snake_case).
interface Mentah {
  kampung_ids: string[]
  bulan: string
  kamar: { total: number; terisi: number; kosong: number; dipesan: number; tidak_tersedia: number }
  penghuni_aktif: number
  ditagih_bulan_ini: number
  diterima_bulan_ini: number
  tunggakan_total: number
  jumlah_telat: number
  telat: {
    id: string
    kampung_id: string
    nama_penghuni: string | null
    no_hp: string | null
    kode_kamar: string | null
    periode: string
    sisa: number
    jatuh_tempo: string
    hari_telat: number
  }[]
  kontrak: {
    h7: number
    h14: number
    h30: number
    daftar: { id: string; nama_penghuni: string | null; kode_kamar: string | null; tanggal_selesai: string; sisa_hari: number }[]
  }
  perbaikan_terbuka: number
  perbaikan: {
    id: string
    judul: string
    kode_kamar: string | null
    prioritas: PrioritasPerawatan
    status: StatusPerawatan
  }[]
  kamar_kosong_lama: { jumlah: number; daftar: { id: string; kode: string; hari_kosong: number }[] }
  bukti_menunggu: {
    jumlah: number
    daftar: { id: string; nama_penghuni: string | null; jumlah_klaim: number; created_at: string }[]
  }
  tren: { bulan: string; jumlah: number }[]
  aktivitas: {
    jenis: BarisAktivitas['jenis']
    waktu: string
    nama: string | null
    judul: string | null
    nominal: number | null
  }[]
  laba_bersih: number | null
  tiket_terlambat: number | null
}

function persenOkupansi(terisi: number, dapatDihuni: number): number {
  return dapatDihuni <= 0 ? 0 : Math.min(100, Math.round((terisi / dapatDihuni) * 100))
}

function petakan(m: Mentah): RingkasanDasbor {
  const k = m.kamar
  return {
    kampungIds: m.kampung_ids,
    bulan: m.bulan,
    kamar: {
      total: k.total,
      terisi: k.terisi,
      kosong: k.kosong,
      dipesan: k.dipesan,
      tidakTersedia: k.tidak_tersedia,
      okupansiPersen: persenOkupansi(k.terisi, k.terisi + k.kosong + k.dipesan),
    },
    penghuniAktif: m.penghuni_aktif,
    ditagihBulanIni: m.ditagih_bulan_ini,
    diterimaBulanIni: m.diterima_bulan_ini,
    tunggakanTotal: m.tunggakan_total,
    jumlahTelat: m.jumlah_telat,
    telat: m.telat.map((t) => ({
      id: t.id,
      kampungId: t.kampung_id,
      namaPenghuni: t.nama_penghuni ?? 'Penghuni',
      noHp: t.no_hp,
      kodeKamar: t.kode_kamar,
      periode: t.periode,
      sisa: t.sisa,
      jatuhTempo: t.jatuh_tempo,
      hariTelat: t.hari_telat,
    })),
    kontrak: {
      h7: m.kontrak.h7,
      h14: m.kontrak.h14,
      h30: m.kontrak.h30,
      daftar: m.kontrak.daftar.map((c) => ({
        id: c.id,
        namaPenghuni: c.nama_penghuni ?? 'Penghuni',
        kodeKamar: c.kode_kamar,
        tanggalSelesai: c.tanggal_selesai,
        sisaHari: c.sisa_hari,
      })),
    },
    jumlahPerbaikanTerbuka: m.perbaikan_terbuka,
    perbaikan: m.perbaikan.map((r) => ({
      id: r.id,
      judul: r.judul,
      kodeKamar: r.kode_kamar,
      prioritas: r.prioritas,
      status: r.status,
    })),
    kamarKosongLama: {
      jumlah: m.kamar_kosong_lama.jumlah,
      daftar: m.kamar_kosong_lama.daftar.map((r) => ({ id: r.id, kode: r.kode, hariKosong: r.hari_kosong })),
    },
    buktiMenunggu: {
      jumlah: m.bukti_menunggu.jumlah,
      daftar: m.bukti_menunggu.daftar.map((b) => ({
        id: b.id,
        namaPenghuni: b.nama_penghuni ?? 'Penghuni',
        jumlahKlaim: b.jumlah_klaim,
        diajukanPada: b.created_at,
      })),
    },
    tren: m.tren,
    aktivitas: m.aktivitas,
    labaBersih: m.laba_bersih,
    tiketTerlambat: m.tiket_terlambat,
  }
}

/** Ringkasan dasbor dihitung di server (security invoker, RLS tetap berlaku). Null bila tidak ada akses. */
export async function ambilRingkasan(kampungIds: string[]): Promise<RingkasanDasbor | null> {
  const { data, error } = await supabase.rpc('ringkasan_dasbor', { p_kampung_ids: kampungIds })
  if (error) throw error
  return data ? petakan(data as Mentah) : null
}
