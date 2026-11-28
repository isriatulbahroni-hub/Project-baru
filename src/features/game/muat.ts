import { pesanError } from '../../lib/errors'
import { ambilDataGame, ambilKampungGame, ambilXp, simpanXp } from './api'
import { bulanWIB } from './tanggal'
import type { DataGame, KampungGame, RingkasanGame } from './tipe'
import { turunkanGame } from './turunan'
import { hitungXpBaru } from './xp-sinkron'

interface HasilMuat {
  data: DataGame
  /** Pesan bila XP baru gagal disimpan; data tetap dipakai apa adanya. */
  peringatan: string | null
}

// Beberapa komponen (halaman Game dan kartu level di dashboard) bisa memuat bersamaan.
// Satu pemuatan per kos dipakai bersama supaya XP tidak ditulis dobel.
const berjalan = new Map<string, Promise<HasilMuat>>()

/**
 * Ambil data nyata, lalu bila pengguna adalah pemilik tulis kejadian XP yang belum tercatat.
 * Aman dipanggil berulang.
 */
function muatData(kampung: KampungGame, profileId: string): Promise<HasilMuat> {
  const kunci = `${kampung.id}:${profileId}`
  const ada = berjalan.get(kunci)
  if (ada) return ada

  const janji = (async (): Promise<HasilMuat> => {
    const data = await ambilDataGame(kampung)
    if (!kampung.pemilik) return { data, peringatan: null }
    try {
      const baru = hitungXpBaru(data, profileId, bulanWIB())
      if (baru.length === 0) return { data, peringatan: null }
      await simpanXp(baru)
      return { data: { ...data, xp: await ambilXp(kampung.id) }, peringatan: null }
    } catch (err) {
      return { data, peringatan: pesanError(err, 'XP terbaru belum bisa disimpan. Coba muat ulang nanti.') }
    }
  })().finally(() => {
    berjalan.delete(kunci)
  })

  berjalan.set(kunci, janji)
  return janji
}

export interface StatusGame {
  /** null = pengguna belum punya/terhubung ke kos. */
  kampung: KampungGame | null
  ringkasan: RingkasanGame | null
  peringatan: string | null
}

export async function muatGame(userId: string): Promise<StatusGame> {
  const kampung = await ambilKampungGame(userId)
  if (!kampung) return { kampung: null, ringkasan: null, peringatan: null }
  const { data, peringatan } = await muatData(kampung, userId)
  return { kampung, ringkasan: turunkanGame(data), peringatan }
}
