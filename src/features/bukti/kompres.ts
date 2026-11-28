/** Sisi terpanjang maksimum hasil kompres (piksel). Cukup jelas untuk membaca nominal dan nama di bukti. */
export const MAKS_SISI = 1280
export const KUALITAS_JPEG = 0.7
/** Batas ukuran berkas asli sebelum dikompres. */
export const MAKS_BERKAS_ASLI = 15 * 1024 * 1024

/** Ukuran baru dengan rasio tetap agar sisi terpanjang tidak melebihi `maks`. Fungsi murni. */
export function hitungUkuran(lebar: number, tinggi: number, maks: number = MAKS_SISI): { lebar: number; tinggi: number } {
  const terpanjang = Math.max(lebar, tinggi)
  if (terpanjang <= maks) return { lebar, tinggi }
  const skala = maks / terpanjang
  return { lebar: Math.max(1, Math.round(lebar * skala)), tinggi: Math.max(1, Math.round(tinggi * skala)) }
}

/**
 * Kecilkan foto dan ubah ke JPEG supaya storage hemat (foto HP 3 sampai 5 MB jadi sekitar 150 sampai 400 KB).
 * Hanya jalan di peramban.
 */
export async function kompresGambar(berkas: File): Promise<Blob> {
  if (!berkas.type.startsWith('image/')) throw new Error('Berkas harus berupa gambar.')
  if (berkas.size > MAKS_BERKAS_ASLI) throw new Error('Gambar terlalu besar. Pilih gambar di bawah 15 MB.')

  const bitmap = await createImageBitmap(berkas)
  const { lebar, tinggi } = hitungUkuran(bitmap.width, bitmap.height)
  const kanvas = document.createElement('canvas')
  kanvas.width = lebar
  kanvas.height = tinggi
  const ctx = kanvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    throw new Error('Peramban tidak mendukung pengolahan gambar.')
  }
  // Latar putih supaya PNG transparan (mis. tangkapan layar) tidak jadi hitam di JPEG.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, lebar, tinggi)
  ctx.drawImage(bitmap, 0, 0, lebar, tinggi)
  bitmap.close()

  const hasil = await new Promise<Blob | null>((selesai) => kanvas.toBlob(selesai, 'image/jpeg', KUALITAS_JPEG))
  if (!hasil) throw new Error('Gagal mengolah gambar. Coba gambar lain.')
  return hasil
}
