import type { PrioritasPerawatan, StatusPerawatan } from '../../lib/types'

export interface RingkasanKamar {
  total: number
  terisi: number
  kosong: number
  perawatan: number
  /** 0-100, dari kamar yang bisa dihuni (di luar yang sedang perawatan). */
  okupansiPersen: number
}

export interface TitikTren {
  /** YYYY-MM */
  bulan: string
  label: string
  jumlah: number
}

export interface BarisTelat {
  id: string
  namaPenghuni: string
  /** Nomor HP penghuni apa adanya dari database (bisa kosong atau tidak valid). */
  noHp: string | null
  kodeKamar: string | null
  /** Periode tagihan, YYYY-MM. */
  periode: string
  sisa: number
  /** YYYY-MM-DD */
  jatuhTempo: string
  hariTelat: number
}

export interface BarisKontrak {
  id: string
  namaPenghuni: string
  kodeKamar: string | null
  /** YYYY-MM-DD */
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

export interface DataDasbor {
  namaKos: string
  kamar: RingkasanKamar
  penghuniAktif: number
  /** Bulan berjalan, YYYY-MM (WIB). */
  bulan: string
  ditagihBulanIni: number
  terkumpulBulanIni: number
  tunggakanTotal: number
  jumlahTelat: number
  /** Maksimal 5 tagihan telat tertua. */
  telat: BarisTelat[]
  /** Pemasukan 6 bulan terakhir, urut dari yang terlama. */
  tren: TitikTren[]
  /** Kontrak aktif yang berakhir dalam 30 hari. */
  kontrakBerakhir: BarisKontrak[]
  jumlahPerbaikanTerbuka: number
  /** Maksimal 3 laporan perbaikan terbaru yang belum selesai. */
  perbaikan: BarisPerbaikan[]
}
