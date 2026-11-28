import type { HasilKirim, PengirimPengingat, PesanPengingat } from '../tipe'

/** "0812-3456-789" / "+62 812..." -> "62812..." ; null bila bukan nomor yang masuk akal. */
export function normalisasiNoHp(noHp: string): string | null {
  let digit = noHp.replace(/\D/g, '')
  if (digit.startsWith('0')) digit = '62' + digit.slice(1)
  else if (digit.startsWith('8')) digit = '62' + digit
  return /^62\d{8,13}$/.test(digit) ? digit : null
}

export function buatTautanWaMe(noHp: string, teks: string): string | null {
  const nomor = normalisasiNoHp(noHp)
  return nomor ? `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}` : null
}

/**
 * Pengirim gratis: membuka chat WhatsApp dengan teks terisi. Pengguna tetap menekan
 * "kirim" sendiri, jadi aplikasi tidak bisa memastikan pesan benar-benar terkirim.
 * Panggil langsung dari handler klik agar browser tidak memblokir jendela baru.
 */
export const pengirimWaMe: PengirimPengingat = {
  kanal: 'wa_me',
  async kirim(pesan: PesanPengingat): Promise<HasilKirim> {
    if (!pesan.noHp) return { ok: false, pesan: 'Nomor HP penghuni belum diisi.' }
    const tautan = buatTautanWaMe(pesan.noHp, pesan.teks)
    if (!tautan) return { ok: false, pesan: 'Nomor HP penghuni tidak valid.' }
    const jendela = window.open(tautan, '_blank')
    if (!jendela) {
      return { ok: false, pesan: 'Browser memblokir jendela baru. Izinkan pop-up lalu coba lagi.' }
    }
    jendela.opener = null
    return { ok: true }
  },
}

/** Satu-satunya tempat memilih kanal. Ganti di sini saat WhatsApp API dipakai. */
export function ambilPengirim(): PengirimPengingat {
  return pengirimWaMe
}
