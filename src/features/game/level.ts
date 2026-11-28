import { KONFIG_LEVEL } from './xp-config'

export interface InfoLevel {
  level: number
  /** Gelar kos, mis. "Kos Berkembang". */
  nama: string
  totalXp: number
  /** XP yang sudah terkumpul di level ini. */
  xpDiLevel: number
  /** XP yang dibutuhkan dari awal level ini sampai level berikutnya. */
  xpSelanjutnya: number
  /** 0-100, untuk bar progres. */
  persen: number
}

/** XP minimal agar mencapai `level` (level 1 = 0 XP). */
export function xpUntukLevel(level: number): number {
  return KONFIG_LEVEL.xpPerTingkat * (level - 1) * level
}

function gelarUntuk(level: number): string {
  let nama: string = KONFIG_LEVEL.gelar[0].nama
  for (const g of KONFIG_LEVEL.gelar) {
    if (level >= g.mulaiLevel) nama = g.nama
  }
  return nama
}

/** Hitung level kos dari total XP. Fungsi murni. */
export function hitungLevel(totalXp: number): InfoLevel {
  const total = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0))

  // Akar persamaan n(n-1) * xpPerTingkat <= total, lalu dikoreksi untuk galat pembulatan.
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * total) / KONFIG_LEVEL.xpPerTingkat)) / 2))
  while (xpUntukLevel(level + 1) <= total) level += 1
  while (level > 1 && xpUntukLevel(level) > total) level -= 1

  const mulai = xpUntukLevel(level)
  const xpSelanjutnya = xpUntukLevel(level + 1) - mulai
  const xpDiLevel = total - mulai
  return {
    level,
    nama: gelarUntuk(level),
    totalXp: total,
    xpDiLevel,
    xpSelanjutnya,
    persen: Math.min(100, Math.round((xpDiLevel / xpSelanjutnya) * 100)),
  }
}
