import { DAFTAR_BADGE, type StatistikBadge } from './badge-config'
import { hitungLevel } from './level'
import { rincianLunas } from './tagihan-util'
import { awalPekan, tanggalWIB } from './tanggal'
import type {
  BadgeItem,
  DataGame,
  KarakterItem,
  Quest,
  RingkasanGame,
  Suasana,
  TagihanGame,
} from './tipe'

const URUTAN_SUASANA: Record<Suasana, number> = { murung: 0, netral: 1, senang: 2 }

/**
 * Ekspresi karakter menurut status bayar:
 * murung = ada tagihan telat, netral = ada tagihan belum lunas tapi belum telat, senang = semua lunas.
 */
export function suasanaPenghuni(tagihan: TagihanGame[]): { suasana: Suasana; alasan: string } {
  const telat = tagihan.filter((t) => t.telat).length
  if (telat > 0) return { suasana: 'murung', alasan: `${telat} tagihan telat` }
  const belum = tagihan.filter((t) => t.status === 'belum_bayar' || t.status === 'sebagian').length
  if (belum > 0) return { suasana: 'netral', alasan: `${belum} tagihan belum lunas` }
  return { suasana: 'senang', alasan: tagihan.length > 0 ? 'Semua tagihan lunas' : 'Belum ada tagihan' }
}

function bangunKarakter(data: DataGame): KarakterItem[] {
  const kodeKamar = new Map<string, string>()
  for (const k of data.kamar) kodeKamar.set(k.id, k.kode)

  const tagihanPenghuni = new Map<string, TagihanGame[]>()
  for (const t of data.tagihan) {
    const daftar = tagihanPenghuni.get(t.tenantId) ?? []
    daftar.push(t)
    tagihanPenghuni.set(t.tenantId, daftar)
  }

  return data.penghuni
    .filter((p) => p.status === 'aktif')
    .map((p): KarakterItem => {
      const { suasana, alasan } = suasanaPenghuni(tagihanPenghuni.get(p.id) ?? [])
      return {
        penghuniId: p.id,
        nama: p.nama,
        kodeKamar: p.roomId ? (kodeKamar.get(p.roomId) ?? null) : null,
        suasana,
        alasan,
      }
    })
    .sort((a, b) => URUTAN_SUASANA[a.suasana] - URUTAN_SUASANA[b.suasana] || a.nama.localeCompare(b.nama, 'id'))
}

/** Quest harian dan mingguan, dibentuk otomatis dari data nyata (tagihan telat, perbaikan terbuka, hunian). */
function bangunQuest(data: DataGame, hariIni: string): Quest[] {
  const pekanIni = awalPekan(hariIni)
  const lunas = rincianLunas(data.tagihan, data.pembayaran)
  const telatSekarang = data.tagihan.filter((t) => t.telat).length
  const lunasTelatSejak = (dari: string) => lunas.filter((l) => !l.tepatWaktu && l.lunasPada >= dari).length

  const terbuka = data.perawatan.filter((p) => p.status === 'baru' || p.status === 'diproses').length
  const perbaikanSelesaiSejak = (dari: string) =>
    data.perawatan.filter(
      (p) => p.status === 'selesai' && p.selesaiPada !== null && tanggalWIB(p.selesaiPada) >= dari,
    ).length

  const kamarAktif = data.kamar.filter((k) => k.status !== 'perawatan')
  const terisi = kamarAktif.filter((k) => k.status === 'terisi').length

  const quest: Quest[] = []

  // ---- Harian
  const telatHariIni = lunasTelatSejak(hariIni)
  if (telatSekarang + telatHariIni > 0) {
    quest.push({
      id: 'harian-tagih-telat',
      jenis: 'harian',
      judul: 'Tagih tagihan yang telat',
      deskripsi:
        telatSekarang > 0
          ? `${telatSekarang} tagihan masih telat. Hubungi penghuninya lalu catat pembayarannya.`
          : 'Semua tagihan telat sudah beres hari ini.',
      progres: telatHariIni,
      target: telatSekarang + telatHariIni,
      selesai: telatSekarang === 0,
    })
  }

  const perbaikanHariIni = perbaikanSelesaiSejak(hariIni)
  if (terbuka + perbaikanHariIni > 0) {
    quest.push({
      id: 'harian-perbaikan',
      jenis: 'harian',
      judul: 'Tangani laporan perbaikan',
      deskripsi:
        terbuka > 0
          ? `${terbuka} laporan perbaikan masih terbuka.`
          : 'Semua laporan perbaikan sudah selesai hari ini.',
      progres: perbaikanHariIni,
      target: terbuka + perbaikanHariIni,
      selesai: terbuka === 0,
    })
  }

  // ---- Mingguan
  if (kamarAktif.length > 0) {
    quest.push({
      id: 'mingguan-kos-penuh',
      jenis: 'mingguan',
      judul: 'Isi semua kamar',
      deskripsi:
        terisi === kamarAktif.length
          ? 'Semua kamar terisi. Pertahankan!'
          : `${kamarAktif.length - terisi} kamar masih kosong.`,
      progres: terisi,
      target: kamarAktif.length,
      selesai: terisi === kamarAktif.length,
    })
  }

  if (data.tagihan.length > 0) {
    quest.push({
      id: 'mingguan-nol-tunggakan',
      jenis: 'mingguan',
      judul: 'Nol tunggakan',
      deskripsi: telatSekarang > 0 ? `${telatSekarang} tagihan telat perlu ditagih.` : 'Tidak ada tagihan telat.',
      progres: telatSekarang === 0 ? 1 : 0,
      target: 1,
      selesai: telatSekarang === 0,
    })
  }

  const perbaikanPekan = perbaikanSelesaiSejak(pekanIni)
  if (terbuka + perbaikanPekan > 0) {
    quest.push({
      id: 'mingguan-perbaikan',
      jenis: 'mingguan',
      judul: 'Rapikan semua perbaikan',
      deskripsi:
        terbuka > 0
          ? `${terbuka} laporan perbaikan belum selesai. ${perbaikanPekan} selesai pekan ini.`
          : `Semua selesai. ${perbaikanPekan} laporan dituntaskan pekan ini.`,
      progres: perbaikanPekan,
      target: terbuka + perbaikanPekan,
      selesai: terbuka === 0,
    })
  }

  return quest
}

function bangunBadge(data: DataGame, level: number): BadgeItem[] {
  const lunas = rincianLunas(data.tagihan, data.pembayaran)
  const kamarAktif = data.kamar.filter((k) => k.status !== 'perawatan')
  const stat: StatistikBadge = {
    lunas: lunas.length,
    tepatWaktu: lunas.filter((l) => l.tepatWaktu).length,
    perbaikanSelesai: data.perawatan.filter((p) => p.status === 'selesai').length,
    level,
    penghuniAktif: data.penghuni.filter((p) => p.status === 'aktif').length,
    kosPenuh:
      (kamarAktif.length > 0 && kamarAktif.every((k) => k.status === 'terisi')) ||
      data.xp.some((e) => e.sumber === 'kamar_terisi_penuh'),
    tunggakan: data.tagihan.filter((t) => t.telat).length,
  }

  return DAFTAR_BADGE.map((b): BadgeItem => {
    const nilai = b.ukur(stat)
    return {
      id: b.id,
      nama: b.nama,
      deskripsi: b.deskripsi,
      ikon: b.ikon,
      diraih: nilai >= b.target,
      progres: Math.min(nilai, b.target),
      target: b.target,
    }
  })
}

/** Ubah data nyata menjadi ringkasan game (level, karakter, quest, badge). Fungsi murni. */
export function turunkanGame(data: DataGame, sekarang: Date = new Date()): RingkasanGame {
  const totalXp = data.xp.reduce((jumlah, e) => jumlah + e.poin, 0)
  const level = hitungLevel(totalXp)
  return {
    totalXp: level.totalXp,
    level,
    karakter: bangunKarakter(data),
    quest: bangunQuest(data, tanggalWIB(sekarang)),
    badge: bangunBadge(data, level.level),
    riwayat: data.xp.slice(0, 8),
  }
}
