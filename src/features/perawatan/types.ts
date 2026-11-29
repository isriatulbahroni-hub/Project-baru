export const STATUS_TIKET = [
  'dilaporkan',
  'disetujui',
  'dijadwalkan',
  'dikerjakan',
  'menunggu_material',
  'selesai',
  'diverifikasi',
  'ditolak',
] as const
export type StatusTiket = (typeof STATUS_TIKET)[number]

export const URGENSI = ['rendah', 'sedang', 'tinggi', 'darurat'] as const
export type Urgensi = (typeof URGENSI)[number]

export const KATEGORI_TIKET = [
  'listrik',
  'air_sanitasi',
  'ac',
  'furnitur',
  'atap_bangunan',
  'internet',
  'kebersihan_hama',
  'keamanan',
  'lainnya',
] as const
export type KategoriTiket = (typeof KATEGORI_TIKET)[number]

export type PeranAset = 'pemilik' | 'teknisi' | 'penghuni'

export const LABEL_STATUS: Record<StatusTiket, string> = {
  dilaporkan: 'Dilaporkan',
  disetujui: 'Disetujui',
  dijadwalkan: 'Dijadwalkan',
  dikerjakan: 'Dikerjakan',
  menunggu_material: 'Menunggu material',
  selesai: 'Selesai',
  diverifikasi: 'Diverifikasi',
  ditolak: 'Ditolak',
}

export const LABEL_URGENSI: Record<Urgensi, string> = {
  rendah: 'Rendah',
  sedang: 'Sedang',
  tinggi: 'Tinggi',
  darurat: 'Darurat',
}

export const LABEL_KATEGORI: Record<KategoriTiket, string> = {
  listrik: 'Listrik',
  air_sanitasi: 'Air & sanitasi',
  ac: 'AC',
  furnitur: 'Furnitur',
  atap_bangunan: 'Atap & bangunan',
  internet: 'Internet',
  kebersihan_hama: 'Kebersihan & hama',
  keamanan: 'Keamanan',
  lainnya: 'Lainnya',
}

export interface Tiket {
  id: string
  kampung_id: string
  nomor: string
  sumber: 'penghuni' | 'pemilik' | 'preventif'
  tenant_id: string | null
  room_id: string | null
  kode_kamar: string | null
  inventory_item_id: string | null
  schedule_id: string | null
  kategori: KategoriTiket
  judul: string
  deskripsi: string | null
  urgensi: Urgensi
  status: StatusTiket
  teknisi_id: string | null
  vendor_id: string | null
  estimasi_biaya: number | null
  biaya_aktual: number | null
  jadwal_mulai: string | null
  jadwal_selesai: string | null
  batas_waktu: string
  catatan_kerja: string | null
  selesai_pada: string | null
  diverifikasi_pada: string | null
  created_at: string
  updated_at: string
  terlambat: boolean
}

export interface Teknisi {
  id: string
  nama: string
  no_hp: string | null
  keahlian: string | null
  aktif: boolean
  profile_id: string | null
}

export interface Vendor {
  id: string
  nama: string
  no_hp: string | null
}

export interface JadwalPreventif {
  id: string
  room_id: string | null
  judul: string
  kategori: KategoriTiket
  interval_hari: number
  berikutnya: string
  terakhir_tiket: string | null
  teknisi_id: string | null
  vendor_id: string | null
  estimasi_biaya: number | null
  catatan: string | null
  aktif: boolean
}

export interface RiwayatTiket {
  id: string
  jenis: 'dibuat' | 'status' | 'penugasan' | 'jadwal'
  status_lama: StatusTiket | null
  status_baru: StatusTiket | null
  created_at: string
}

export interface MediaTiket {
  id: string
  jenis: 'foto' | 'video' | 'bukti_selesai'
  path: string
  tipe_mime: string | null
  created_at: string
}

export interface KamarRingkas {
  id: string
  kode: string
}

/** Siapa pengguna ini terhadap kos yang sedang dibuka. Ditentukan dari data (sesuai RLS), bukan label profil. */
export interface KonteksAset {
  peran: PeranAset
  kampungId: string
  namaKampung: string | null
  tenantId: string | null
  roomId: string | null
  teknisiId: string | null
}
