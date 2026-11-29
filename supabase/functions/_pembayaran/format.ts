// Pemformat murni untuk kwitansi (tanpa dependensi, diuji dengan node --test).

const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

function rangkai(n: number): string {
  if (n < 12) return SATUAN[n]
  if (n < 20) return `${rangkai(n - 10)} belas`
  if (n < 100) return `${rangkai(Math.floor(n / 10))} puluh ${rangkai(n % 10)}`
  if (n < 200) return `seratus ${rangkai(n - 100)}`
  if (n < 1000) return `${rangkai(Math.floor(n / 100))} ratus ${rangkai(n % 100)}`
  if (n < 2000) return `seribu ${rangkai(n - 1000)}`
  if (n < 1e6) return `${rangkai(Math.floor(n / 1000))} ribu ${rangkai(n % 1000)}`
  if (n < 1e9) return `${rangkai(Math.floor(n / 1e6))} juta ${rangkai(n % 1e6)}`
  if (n < 1e12) return `${rangkai(Math.floor(n / 1e9))} miliar ${rangkai(n % 1e9)}`
  return `${rangkai(Math.floor(n / 1e12))} triliun ${rangkai(n % 1e12)}`
}

/** 1250000 -> "satu juta dua ratus lima puluh ribu". */
export function terbilang(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('Bilangan harus bulat dan tidak negatif.')
  if (n === 0) return 'nol'
  return rangkai(n).replace(/\s+/g, ' ').trim()
}

export function rupiah(n: number): string {
  return 'Rp ' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** "2026-11-28" -> "28 November 2026". */
export function tanggalId(tanggal: string): string {
  const [tahun, bulan, hari] = tanggal.slice(0, 10).split('-')
  return `${Number(hari)} ${BULAN[Number(bulan) - 1] ?? bulan} ${tahun}`
}

/** "2026-11-01" -> "November 2026". */
export function bulanTahun(periode: string): string {
  const [tahun, bulan] = periode.slice(0, 7).split('-')
  return `${BULAN[Number(bulan) - 1] ?? bulan} ${tahun}`
}

/** Tanggal (WIB) dari timestamp ISO. */
export function tanggalWibDariIso(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
}

/** Font standar PDF hanya mendukung Latin-1; karakter lain diganti agar tidak error. */
export function amanTeks(teks: string): string {
  return teks.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '?')
}
