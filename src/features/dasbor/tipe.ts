import type { PrioritasPerawatan, StatusPerawatan } from '../../lib/types'

/** Peran pengguna di sebuah properti, dari yang paling longgar ke paling terbatas. */
export type PeranDasbor = 'pengelola' | 'staf' | 'auditor'

/** Apa saja yang boleh dilihat dan dilakukan pada dasbor untuk satu peran. */
export interface IzinDasbor {
  /** Tombol tindakan (catat pembayaran, tambah penghuni, ingatkan WA, dst.). */
  tindakan: boolean
  /** Angka keuangan: diterima vs belum, laba, tren, prediksi. */
  keuangan: boolean
}

export interface Properti {
  id: string
  nama: string
}

export interface RingkasanKamar {
  total: number
  terisi: number
  kosong: number
  dipesan: number
  tidakTersedia: number
  /** 0-100. terisi dibagi (terisi + kosong + dipesan); kamar perawatan/renovasi tidak dihitung. */
  okupansiPersen: number
}

export interface TitikTren {
  /** YYYY-MM */
  bulan: string
  jumlah: number
}

export interface BarisTelat {
  id: string
  kampungId: string
  namaPenghuni: string
  /** Nomor HP apa adanya dari database (bisa kosong atau tidak valid). */
  noHp: string | null
  kodeKamar: string | null
  /** YYYY-MM */
  periode: string
  sisa: number
  jatuhTempo: string
  hariTelat: number
}

export interface BarisKontrak {
  id: string
  namaPenghuni: string
  kodeKamar: string | null
  tanggalSelesai: string
  sisaHari: number
}

export interface BarisPerbaikan {
  id: string
  judul: string
  kodeKamar: string | null
  prioritas: PrioritasPerawatan
  status: StatusPerawatan
}

export interface BarisKamarKosong {
  id: string
  kode: string
  hariKosong: number
}

export interface BarisBukti {
  id: string
  namaPenghuni: string
  jumlahKlaim: number
  /** ISO timestamptz */
  diajukanPada: string
}

export interface BarisAktivitas {
  jenis: 'pembayaran' | 'perbaikan' | 'bukti'
  /** ISO timestamptz */
  waktu: string
  nama: string | null
  judul: string | null
  nominal: number | null
}

export interface RingkasanDasbor {
  kampungIds: string[]
  /** Bulan berjalan, YYYY-MM (WIB). */
  bulan: string
  kamar: RingkasanKamar
  penghuniAktif: number
  ditagihBulanIni: number
  diterimaBulanIni: number
  tunggakanTotal: number
  jumlahTelat: number
  /** Maksimal 5 tagihan telat tertua. */
  telat: BarisTelat[]
  kontrak: { h7: number; h14: number; h30: number; daftar: BarisKontrak[] }
  jumlahPerbaikanTerbuka: number
  perbaikan: BarisPerbaikan[]
  kamarKosongLama: { jumlah: number; daftar: BarisKamarKosong[] }
  buktiMenunggu: { jumlah: number; daftar: BarisBukti[] }
  /** 6 bulan terakhir, urut dari yang terlama; elemen terakhir = bulan berjalan. */
  tren: TitikTren[]
  aktivitas: BarisAktivitas[]
  /** null = datanya belum tersedia (menunggu pengeluaran dari fitur tagihan). */
  labaBersih: number | null
  /** null = datanya belum tersedia (menunggu tiket dari fitur perawatan). */
  tiketTerlambat: number | null
}

export interface PrediksiBulanDepan {
  /** Rupiah, bilangan bulat. */
  nilai: number
  /** Bulan yang dipakai merata-rata, YYYY-MM. */
  bulanDipakai: string[]
}
