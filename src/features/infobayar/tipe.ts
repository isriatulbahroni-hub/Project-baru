export interface InfoBayar {
  bankNama: string
  bankRekening: string
  bankAtasNama: string
  /** Nomor WhatsApp pemilik untuk konfirmasi pembayaran (apa adanya). */
  kontakWa: string
  catatan: string
  /** Path gambar QRIS di Storage, null bila belum ada. */
  qrisPath: string | null
}

export const INFO_KOSONG: InfoBayar = {
  bankNama: '',
  bankRekening: '',
  bankAtasNama: '',
  kontakWa: '',
  catatan: '',
  qrisPath: null,
}
