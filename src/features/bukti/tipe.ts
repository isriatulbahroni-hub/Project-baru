export type StatusBukti = 'menunggu' | 'disetujui' | 'ditolak'

/** Bukti transfer yang dikirim penghuni (tabel payment_proofs). */
export interface BuktiSaya {
  id: string
  status: StatusBukti
  jumlahKlaim: number | null
  alasanTolak: string | null
  /** Path file di Storage; null setelah file dihapus otomatis. */
  filePath: string | null
  /** Timestamp ISO. */
  dibuat: string
}

/** Satu bukti yang menunggu ditinjau pemilik, lengkap dengan info tagihannya. */
export interface BuktiMasuk {
  id: string
  filePath: string
  jumlahKlaim: number | null
  catatan: string | null
  /** Timestamp ISO. */
  dibuat: string
  namaPenghuni: string
  /** YYYY-MM-DD (tanggal 1 bulan tagihan). */
  periode: string
  sisa: number
}
