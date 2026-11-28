/**
 * Ubah nomor HP Indonesia ke format internasional tanpa tanda plus (untuk wa.me).
 * "0812-3456-7890" -> "6281234567890", "+62 812 3456 7890" -> "6281234567890".
 * Mengembalikan null bila kosong atau panjangnya tidak masuk akal.
 */
export function normalisasiNoHp(noHp: string | null | undefined): string | null {
  if (!noHp) return null
  let angka = noHp.replace(/\D/g, '')
  if (angka.startsWith('00')) angka = angka.slice(2)
  if (angka.startsWith('0')) angka = `62${angka.slice(1)}`
  else if (angka.startsWith('8')) angka = `62${angka}`
  return angka.length >= 10 && angka.length <= 15 ? angka : null
}

/** Tautan WhatsApp (wa.me) dengan pesan terisi. Null bila nomor tidak valid. */
export function tautanWhatsApp(noHp: string | null | undefined, pesan: string): string | null {
  const nomor = normalisasiNoHp(noHp)
  return nomor ? `https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}` : null
}
