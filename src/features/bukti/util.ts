/** Ambil angka bulat dari teks input ("1.500.000" -> 1500000). Kosong atau bukan angka -> null. */
export function angkaDariTeks(teks: string): number | null {
  const digit = teks.replace(/\D/g, '')
  if (!digit) return null
  const n = Number(digit)
  return Number.isSafeInteger(n) ? n : null
}

const PESAN_SERVER = [
  'Sudah ada 3 bukti',
  'Bukti ini sudah ditinjau',
  'Tagihan ini sudah lunas',
  'Nominal melebihi sisa tagihan',
  'Nominal pembayaran harus lebih dari nol',
  'Hanya pemilik kos',
  'Bukti tidak ditemukan',
]

/** Pesan aman untuk pengguna. Pesan dari fungsi database kita sendiri diteruskan; sisanya diganti pesan umum. */
export function pesanBukti(err: unknown, cadangan = 'Terjadi kesalahan. Coba lagi.'): string {
  const msg = err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message ?? '') : ''
  const cocok = PESAN_SERVER.find((awal) => msg.startsWith(awal))
  if (cocok) return msg
  if (/row-level security|violates row-level|not authorized|unauthorized/i.test(msg)) {
    return 'Bukti tidak bisa dikirim untuk tagihan ini. Pastikan tagihan belum lunas.'
  }
  if (/exceeded the maximum allowed size|too large|payload/i.test(msg)) return 'Gambar terlalu besar. Pilih gambar yang lebih kecil.'
  if (/mime type|invalid.*type/i.test(msg)) return 'Format gambar tidak didukung. Pakai JPG, PNG, atau WebP.'
  if (/failed to fetch|network/i.test(msg)) return 'Tidak ada koneksi. Periksa internet kamu.'
  if (err instanceof Error && msg && !/supabase|postgres|pgrst/i.test(msg) && msg.length < 120) return msg
  return cadangan
}
