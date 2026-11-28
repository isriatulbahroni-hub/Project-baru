/** Ubah error apa pun menjadi pesan bahasa Indonesia yang aman ditampilkan. */
export function pesanError(err: unknown, cadangan = 'Terjadi kesalahan. Coba lagi.'): string {
  if (err && typeof err === 'object') {
    const kode = 'code' in err ? String((err as { code: unknown }).code ?? '') : ''
    const msg = 'message' in err ? String((err as { message: unknown }).message ?? '') : ''

    if (kode === 'same_password' || /should be different from the old password/i.test(msg))
      return 'Kata sandi baru tidak boleh sama dengan kata sandi lama. Pakai kata sandi yang berbeda.'
    if (kode === 'weak_password' || /weak and easy to guess|known to be weak/i.test(msg))
      return 'Kata sandi terlalu mudah ditebak. Coba campur huruf, angka, dan simbol.'
    if (kode === 'session_not_found' || kode === 'session_expired' || /auth session missing|session.*(expired|not found)/i.test(msg))
      return 'Tautan sudah kedaluwarsa. Minta tautan lupa kata sandi yang baru.'
    if (kode === 'over_request_rate_limit' || kode === 'over_email_send_rate_limit' || /rate limit|too many requests/i.test(msg))
      return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.'
    if (/invalid login credentials/i.test(msg)) return 'Email atau kata sandi salah.'
    if (/email not confirmed/i.test(msg)) return 'Email belum dikonfirmasi. Cek kotak masuk kamu.'
    if (/already registered/i.test(msg)) return 'Email sudah terdaftar. Silakan masuk.'
    if (/failed to fetch|network/i.test(msg)) return 'Tidak ada koneksi. Periksa internet kamu.'
    if (/password should be at least/i.test(msg)) return 'Kata sandi minimal 6 karakter.'
  }
  return cadangan
}
