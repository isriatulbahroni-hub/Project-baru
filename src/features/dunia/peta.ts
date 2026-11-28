/**
 * Tata letak SATU dunia yang menyatu.
 * Sumbu X membentang dari kampung (kiri) ke kota (kanan) lewat satu jalan raya yang sama.
 * Tidak ada batas zona: rumah kampung berangsur menjadi ruko lalu gedung bertingkat.
 * Semua posisi dibuat deterministik (benih tetap) sehingga dunia selalu sama bagi semua pemain.
 */

export type JenisBangunan = 'rumah' | 'ruko' | 'gedung'

export type Bangunan = {
  id: string
  jenis: JenisBangunan
  x: number
  z: number
  lebar: number
  tinggi: number
  dalam: number
  warna: string
  atap: string
}

export type Pohon = { id: string; x: number; z: number; skala: number }

export type JalanSilang = { x: number; lebar: number; z: number; panjang: number; warna: string }

export type PetakSawah = { id: string; x: number; z: number; lebar: number; dalam: number; warna: string }

export const X_MIN = -80
export const X_MAX = 80
export const Z_MIN = -48
export const Z_MAX = 48
export const LEBAR_JALAN_UTAMA = 6

/** Bangunan kos pengguna: sisi utara jalan (z negatif) supaya muka bangunan menghadap kamera. */
export const POS_KOS = { x: -16, z: -9 }
export const LEBAR_KOS_MAKS = 16
export const DALAM_KOS = 8

export const POS_MASJID = { x: -46, z: 9 }
export const POS_WARUNG = { x: -32, z: 6 }

/** Dua gang kampung dan satu jalan silang kota. */
export const JALAN_SILANG: JalanSilang[] = [
  { x: -56, lebar: 2, z: 6, panjang: 56, warna: '#d6c7a1' },
  { x: -26, lebar: 2, z: 6, panjang: 56, warna: '#d6c7a1' },
  { x: 30, lebar: 6, z: 0, panjang: 90, warna: '#4b5563' },
]

function benih(awal: number): () => number {
  let a = awal >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pilih(daftar: string[], acak: () => number): string {
  return daftar[Math.floor(acak() * daftar.length)]
}

/** Jenis bangunan berubah berangsur dari kiri ke kanan. */
function jenisDi(x: number): JenisBangunan {
  if (x < -6) return 'rumah'
  if (x < 14) return 'ruko'
  return 'gedung'
}

function ukuran(jenis: JenisBangunan, acak: () => number) {
  if (jenis === 'rumah') return { lebar: 4.5 + acak() * 1.5, tinggi: 2.8 + acak() * 1.2, dalam: 5, jarakJalan: 3 }
  if (jenis === 'ruko') return { lebar: 5 + acak(), tinggi: 6 + Math.floor(acak() * 2) * 3, dalam: 6, jarakJalan: 1 }
  return { lebar: 8 + acak() * 2, tinggi: 14 + acak() * 16, dalam: 9, jarakJalan: 2 }
}

const WARNA_RUMAH = ['#fde68a', '#fecaca', '#bfdbfe', '#d9f99d', '#e9d5ff', '#fed7aa']
const ATAP_RUMAH = ['#b45309', '#9a3412', '#7c2d12']
const WARNA_RUKO = ['#e5e7eb', '#fcd34d', '#93c5fd', '#fda4af']
const ATAP_RUKO = ['#dc2626', '#2563eb', '#16a34a', '#ea580c']
const WARNA_GEDUNG = ['#94a3b8', '#64748b', '#cbd5e1', '#a1a1aa']
const ATAP_GEDUNG = ['#475569', '#334155']

/** Apakah titik (x, z) bertabrakan dengan jalan silang atau bangunan khusus? */
function terhalang(x: number, z: number, lebar: number): boolean {
  const setengah = lebar / 2
  if (JALAN_SILANG.some((j) => Math.abs(x - j.x) < setengah + j.lebar / 2 + 1)) return true
  if (z < 0 && Math.abs(x - POS_KOS.x) < setengah + LEBAR_KOS_MAKS / 2 + 1) return true
  if (z > 0 && Math.abs(x - POS_MASJID.x) < setengah + 8) return true
  if (z > 0 && Math.abs(x - POS_WARUNG.x) < setengah + 4) return true
  return false
}

function buatBangunan(): Bangunan[] {
  const acak = benih(2027)
  const hasil: Bangunan[] = []
  for (const sisi of [1, -1]) {
    let x = -66
    let urut = 0
    while (x < 66) {
      const jenis = jenisDi(x)
      const u = ukuran(jenis, acak)
      const jarak = jenis === 'rumah' ? 1.5 + acak() * 2 : jenis === 'ruko' ? 0.2 : 2 + acak() * 2
      const pusat = x + u.lebar / 2
      const z = sisi * (LEBAR_JALAN_UTAMA / 2 + u.jarakJalan + u.dalam / 2)
      if (!terhalang(pusat, z, u.lebar)) {
        hasil.push({
          id: `b${sisi > 0 ? 'u' : 's'}${urut}`,
          jenis,
          x: pusat,
          z,
          lebar: u.lebar,
          tinggi: u.tinggi,
          dalam: u.dalam,
          warna: pilih(jenis === 'rumah' ? WARNA_RUMAH : jenis === 'ruko' ? WARNA_RUKO : WARNA_GEDUNG, acak),
          atap: pilih(jenis === 'rumah' ? ATAP_RUMAH : jenis === 'ruko' ? ATAP_RUKO : ATAP_GEDUNG, acak),
        })
      }
      x += u.lebar + jarak
      urut += 1
    }
  }
  return hasil
}

function buatPohon(): Pohon[] {
  const acak = benih(77)
  const hasil: Pohon[] = []
  for (let i = 0; i < 34; i += 1) {
    const x = -68 + acak() * 60
    const z = acak() < 0.65 ? 17 + acak() * 15 : -(16 + acak() * 7)
    const skala = 0.8 + acak() * 0.6
    if (JALAN_SILANG.some((j) => j.x < 0 && Math.abs(x - j.x) < j.lebar / 2 + 1.5)) continue
    hasil.push({ id: `p${i}`, x, z, skala })
  }
  return hasil
}

export const BANGUNAN: Bangunan[] = buatBangunan()
export const POHON: Pohon[] = buatPohon()

/** Petak sawah di tepi kampung (sisi utara, x negatif). */
export const SAWAH: PetakSawah[] = Array.from({ length: 4 }, (_, i) => ({
  id: `s${i}`,
  x: -37,
  z: -27 - i * 5,
  lebar: 50,
  dalam: 4.2,
  warna: i % 2 === 0 ? '#86b94a' : '#6fa63a',
}))
