/** Ubah error apa pun menjadi pesan bahasa Indonesia yang aman ditampilkan. */
export function pesanError(err: unknown, cadangan = 'Terjadi kesalahan. Coba lagi.'): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message: unknown }).message)
    if (/invalid login credentials/i.test(msg)) return 'Email atau kata sandi salah.'
    if (/email not confirmed/i.test(msg)) return 'Email belum dikonfirmasi. Cek kotak masuk kamu.'
    if (/already registered/i.test(msg)) return 'Email sudah terdaftar. Silakan masuk.'
    if (/failed to fetch|network/i.test(msg)) return 'Tidak ada koneksi. Periksa internet kamu.'
    if (/password should be at least/i.test(msg)) return 'Kata sandi minimal 6 karakter.'
  }
  return cadangan
}
