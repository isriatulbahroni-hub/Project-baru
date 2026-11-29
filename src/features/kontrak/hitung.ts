/**
 * Hitungan murni modul penghuni & kontrak (tanpa jaringan, tanpa impor) supaya mudah diuji.
 * Semua nominal = rupiah bilangan bulat. Tanggal = 'YYYY-MM-DD' (tanggal murni, bukan waktu).
 * Tidak ada penilaian/"rating" perilaku penghuni di sini: hanya fakta kondisi kamar dan angka.
 */

// ------------------------------------------------------------------ tanggal murni

const MS_PER_HARI = 86_400_000

/** Selisih hari: positif bila `ke` setelah `dari`. */
export function selisihHariMurni(dari: string, ke: string): number {
  return Math.round((new Date(`${ke}T00:00:00Z`).getTime() - new Date(`${dari}T00:00:00Z`).getTime()) / MS_PER_HARI)
}

function hariDalamBulan(tahun: number, bulan: number): number {
  return new Date(Date.UTC(tahun, bulan, 0)).getUTCDate()
}

/** Tambah n bulan; tanggal 31 dipotong ke akhir bulan tujuan (31 Jan + 1 bulan = 28/29 Feb). */
export function tambahBulan(tanggal: string, n: number): string {
  if (!Number.isInteger(n)) throw new RangeError('jumlah bulan harus bilangan bulat')
  const t = Number(tanggal.slice(0, 4))
  const b = Number(tanggal.slice(5, 7))
  const h = Number(tanggal.slice(8, 10))
  const awal = new Date(Date.UTC(t, b - 1 + n, 1))
  const tahun = awal.getUTCFullYear()
  const bulan = awal.getUTCMonth() + 1
  const hari = Math.min(h, hariDalamBulan(tahun, bulan))
  return `${tahun}-${String(bulan).padStart(2, '0')}-${String(hari).padStart(2, '0')}`
}

// ------------------------------------------------------------------ kontrak habis

/** 0 = sudah lewat tanggal selesai tetapi masih aktif; 7/14/30 = sisa hari paling lama. Sama dengan view v_kontrak_akan_habis. */
export type BucketHabis = 0 | 7 | 14 | 30

export function bucketKontrakHabis(tanggalSelesai: string | null, hariIni: string): BucketHabis | null {
  if (!tanggalSelesai) return null
  const sisa = selisihHariMurni(hariIni, tanggalSelesai)
  if (sisa < 0) return 0
  if (sisa <= 7) return 7
  if (sisa <= 14) return 14
  if (sisa <= 30) return 30
  return null
}

export function ringkasKontrakHabis(
  daftar: { tanggalSelesai: string | null; status: string }[],
  hariIni: string,
): Record<BucketHabis, number> {
  const hasil: Record<BucketHabis, number> = { 0: 0, 7: 0, 14: 0, 30: 0 }
  for (const k of daftar) {
    if (k.status !== 'aktif') continue
    const b = bucketKontrakHabis(k.tanggalSelesai, hariIni)
    if (b !== null) hasil[b] += 1
  }
  return hasil
}

/** Pesan galat (string) bila isian perpanjangan tidak sah; null bila sah. */
export function validasiPerpanjangan(selesaiLama: string | null, mulai: string, selesaiBaru: string, hargaBaru: number | null): string | null {
  if (!selesaiBaru) return 'Tanggal selesai baru wajib diisi.'
  if (selesaiBaru <= (selesaiLama ?? mulai)) return 'Tanggal selesai baru harus setelah tanggal selesai kontrak saat ini.'
  if (hargaBaru !== null && (!Number.isSafeInteger(hargaBaru) || hargaBaru <= 0)) return 'Harga sewa baru tidak valid.'
  return null
}

// ------------------------------------------------------------------ deposit

export interface PotonganDeposit {
  alasan: string
  jumlah: number
}

export interface HasilDeposit {
  totalPotongan: number
  /** Yang dikembalikan ke penghuni = diterima - total potongan. */
  kembali: number
}

/** Hitung deposit kembali. Setiap potongan wajib beralasan dan > 0; total tidak boleh melebihi deposit diterima (sama dengan aturan database). */
export function hitungDeposit(diterima: number, potongan: PotonganDeposit[]): HasilDeposit {
  if (!Number.isSafeInteger(diterima) || diterima < 0) throw new RangeError('deposit diterima harus bilangan bulat rupiah >= 0')
  let total = 0
  for (const p of potongan) {
    if (p.alasan.trim() === '') throw new RangeError('setiap potongan wajib beralasan')
    if (!Number.isSafeInteger(p.jumlah) || p.jumlah <= 0) throw new RangeError('jumlah potongan harus bilangan bulat rupiah > 0')
    total += p.jumlah
  }
  if (total > diterima) throw new RangeError('total potongan melebihi deposit yang diterima')
  return { totalPotongan: total, kembali: diterima - total }
}

/** Sisa deposit yang masih boleh dipotong. */
export function sisaBolehDipotong(diterima: number, potongan: PotonganDeposit[]): number {
  const total = potongan.reduce((s, p) => s + p.jumlah, 0)
  return Math.max(diterima - total, 0)
}

// ------------------------------------------------------------------ checklist kamar

export type KondisiItem = 'baik' | 'rusak_ringan' | 'rusak_berat' | 'hilang' | 'tidak_ada'

export interface ItemChecklist {
  kode: string
  label: string
  kondisi: KondisiItem
  catatan?: string
}

export const LABEL_KONDISI: Record<KondisiItem, string> = {
  baik: 'Baik',
  rusak_ringan: 'Rusak ringan',
  rusak_berat: 'Rusak berat',
  hilang: 'Hilang',
  tidak_ada: 'Tidak ada',
}

export const URUTAN_KONDISI: KondisiItem[] = ['baik', 'rusak_ringan', 'rusak_berat', 'hilang', 'tidak_ada']

export const ITEM_DEFAULT: { kode: string; label: string }[] = [
  { kode: 'dinding', label: 'Dinding dan cat' },
  { kode: 'lantai', label: 'Lantai' },
  { kode: 'pintu_kunci', label: 'Pintu dan kunci' },
  { kode: 'jendela', label: 'Jendela dan gorden' },
  { kode: 'kasur', label: 'Kasur dan tempat tidur' },
  { kode: 'lemari', label: 'Lemari' },
  { kode: 'meja_kursi', label: 'Meja dan kursi' },
  { kode: 'ac_kipas', label: 'AC / kipas angin' },
  { kode: 'listrik', label: 'Lampu dan stopkontak' },
  { kode: 'kamar_mandi', label: 'Kamar mandi dan keran' },
  { kode: 'kebersihan', label: 'Kebersihan' },
]

const PERINGKAT: Record<KondisiItem, number> = { tidak_ada: -1, baik: 0, rusak_ringan: 1, rusak_berat: 2, hilang: 3 }

function kondisiSah(nilai: unknown): nilai is KondisiItem {
  return typeof nilai === 'string' && Object.prototype.hasOwnProperty.call(PERINGKAT, nilai)
}

/** Daftar awal: semua item berkondisi baik. */
export function checklistBaru(): ItemChecklist[] {
  return ITEM_DEFAULT.map((i) => ({ ...i, kondisi: 'baik' as const }))
}

/** Baca jsonb dari database dengan aman; baris yang rusak bentuknya dibuang. */
export function bacaChecklist(nilai: unknown): ItemChecklist[] {
  if (!Array.isArray(nilai)) return []
  const hasil: ItemChecklist[] = []
  for (const x of nilai) {
    if (!x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    if (typeof o.kode !== 'string' || typeof o.label !== 'string' || !kondisiSah(o.kondisi)) continue
    hasil.push({
      kode: o.kode,
      label: o.label,
      kondisi: o.kondisi,
      ...(typeof o.catatan === 'string' && o.catatan.trim() !== '' ? { catatan: o.catatan } : {}),
    })
  }
  return hasil
}

/** Item yang kondisinya lebih buruk saat keluar dibanding saat masuk (bahan pertimbangan potongan deposit). */
export function kerusakanBaru(masuk: ItemChecklist[], keluar: ItemChecklist[]): ItemChecklist[] {
  const awal = new Map(masuk.map((i) => [i.kode, PERINGKAT[i.kondisi]]))
  return keluar.filter((i) => {
    const sekarang = PERINGKAT[i.kondisi]
    if (sekarang <= 0) return false
    return sekarang > (awal.get(i.kode) ?? 0)
  })
}

export function ringkasChecklist(items: ItemChecklist[]): { total: number; baik: number; bermasalah: number } {
  const bermasalah = items.filter((i) => PERINGKAT[i.kondisi] > 0).length
  const baik = items.filter((i) => i.kondisi === 'baik').length
  return { total: items.length, baik, bermasalah }
}

// ------------------------------------------------------------------ identitas & berkas

export function nikValid(nik: string): boolean {
  return /^[0-9]{16}$/.test(nik)
}

const EKSTENSI_BOLEH = ['jpg', 'jpeg', 'png', 'webp', 'pdf']

/** Ekstensi berkas yang diizinkan (huruf kecil), atau null bila tidak diizinkan. */
export function ekstensiAman(namaFile: string): string | null {
  const titik = namaFile.lastIndexOf('.')
  if (titik < 0) return null
  const ekstensi = namaFile.slice(titik + 1).toLowerCase()
  return EKSTENSI_BOLEH.includes(ekstensi) ? ekstensi : null
}

// ------------------------------------------------------------------ templat dokumen kontrak

export const KUNCI_TEMPLAT = [
  'nama_kos',
  'alamat_kos',
  'nama_penghuni',
  'no_hp',
  'nik',
  'kode_kamar',
  'tanggal_mulai',
  'tanggal_selesai',
  'harga_bulanan',
  'deposit',
  'tanggal_cetak',
] as const

const POLA_KUNCI = /\{\{\s*([a-z_]+)\s*\}\}/g

/** Kunci {{...}} di templat yang tidak dikenal (kemungkinan salah ketik). */
export function kunciTakDikenal(templat: string): string[] {
  const dikenal = new Set<string>(KUNCI_TEMPLAT)
  const hasil = new Set<string>()
  for (const m of templat.matchAll(POLA_KUNCI)) {
    if (!dikenal.has(m[1])) hasil.add(m[1])
  }
  return [...hasil]
}

/** Isi templat. Kunci dikenal tanpa nilai menjadi "-"; kunci tak dikenal dibiarkan apa adanya. */
export function isiTemplat(templat: string, data: Partial<Record<(typeof KUNCI_TEMPLAT)[number], string>>): string {
  const dikenal = new Set<string>(KUNCI_TEMPLAT)
  return templat.replace(POLA_KUNCI, (utuh, kunci: string) => {
    if (!dikenal.has(kunci)) return utuh
    const nilai = (data as Record<string, string | undefined>)[kunci]
    return nilai && nilai.trim() !== '' ? nilai : '-'
  })
}

export function escapeHtml(teks: string): string {
  return teks
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
