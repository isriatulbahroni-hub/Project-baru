/**
 * Kontrak payment gateway. TIDAK ADA implementasi nyata di sini (sengaja).
 *
 * Gateway sungguhan (Midtrans, Xendit, dll.) ditambahkan belakangan sebagai kelas yang
 * mengimplementasikan `PaymentGateway`, lalu didaftarkan lewat `daftarkanGateway`.
 * Implementasi yang butuh kunci rahasia harus berjalan di server (Supabase Edge Function),
 * bukan di frontend: kunci rahasia dilarang masuk bundle klien (lihat docs/ARCHITECTURE.md).
 * Frontend cukup memanggil Edge Function yang membungkus gateway itu.
 */

export type StatusGateway = 'menunggu' | 'berhasil' | 'gagal' | 'kedaluwarsa' | 'dibatalkan'

export type KanalGateway = 'qris' | 'virtual_account' | 'ewallet' | 'transfer_bank'

export interface DataPembayar {
  nama: string
  noHp?: string
  email?: string
}

export interface PermintaanPembayaran {
  /** id tagihan (invoices.id) yang dibayar. */
  tagihanId: string
  /** Rupiah bulat. */
  jumlah: number
  deskripsi: string
  pembayar: DataPembayar
  kanal?: KanalGateway
  /** ISO 8601 */
  kedaluwarsaPada?: string
}

export interface SesiPembayaran {
  /** id transaksi di sisi gateway. */
  idGateway: string
  tagihanId: string
  jumlah: number
  status: StatusGateway
  /** Tautan halaman bayar (bila ada). */
  urlBayar?: string
  /** Kode bayar / nomor virtual account / string QRIS (bila ada). */
  kodeBayar?: string
  kedaluwarsaPada?: string
}

export interface HasilWebhook {
  /** false bila tanda tangan tidak cocok; abaikan pemberitahuan itu. */
  valid: boolean
  sesi?: SesiPembayaran
}

export interface PaymentGateway {
  /** Nama unik, contoh: 'midtrans'. */
  readonly nama: string
  readonly kanalDidukung: readonly KanalGateway[]

  buatPembayaran(permintaan: PermintaanPembayaran): Promise<SesiPembayaran>
  cekStatus(idGateway: string): Promise<SesiPembayaran>
  batalkan(idGateway: string): Promise<void>
  /** Verifikasi dan baca pemberitahuan (webhook) dari gateway. */
  verifikasiWebhook(headers: Record<string, string>, isiMentah: string): Promise<HasilWebhook>
}
