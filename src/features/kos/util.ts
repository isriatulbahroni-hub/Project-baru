import type { Lease, StatusKamar, StatusKontrak, StatusPenghuni } from '../../lib/types'
import type { KontrakTerurai, NilaiKontrak } from './tipe'

export const LABEL_STATUS_KAMAR: Record<StatusKamar, string> = {
  kosong: 'Kosong',
  terisi: 'Terisi',
  perawatan: 'Perawatan',
}

export const LABEL_STATUS_PENGHUNI: Record<StatusPenghuni, string> = {
  aktif: 'Aktif',
  keluar: 'Sudah keluar',
}

export const LABEL_STATUS_KONTRAK: Record<StatusKontrak, string> = {
  aktif: 'Aktif',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
}

/** Tanggal hari ini (zona waktu perangkat) dalam format YYYY-MM-DD untuk input date. */
export function hariIni(): string {
  const d = new Date()
  const bulan = String(d.getMonth() + 1).padStart(2, '0')
  const tanggal = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${bulan}-${tanggal}`
}

/** Urutan alami: kamar 2 sebelum kamar 10. */
export function urutKode(a: string, b: string): number {
  return a.localeCompare(b, 'id', { numeric: true })
}

/** Ubah nomor WhatsApp apa pun (0812..., +62 812..., 812...) menjadi 62812... */
export function normalisasiWa(no: string): string {
  const digit = no.replace(/\D/g, '')
  if (digit.startsWith('0')) return `62${digit.slice(1)}`
  if (digit.startsWith('8')) return `62${digit}`
  return digit
}

export function waValid(no: string): boolean {
  return /^62\d{8,13}$/.test(normalisasiWa(no))
}

export function linkWa(no: string): string {
  return `https://wa.me/${normalisasiWa(no)}`
}

export function tampilWa(no: string): string {
  return `+${normalisasiWa(no)}`
}

/** Fasilitas disimpan sebagai teks dipisah koma di kolom rooms.fasilitas. */
export function daftarFasilitas(teks: string | null): string[] {
  return (teks ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** Ambil angka bulat dari teks input ("1.500.000" -> 1500000). Kosong -> null. */
export function angka(teks: string): number | null {
  const digit = teks.replace(/\D/g, '')
  return digit ? Number(digit) : null
}

/** Validasi isian kontrak. Mengembalikan pesan error (string) atau hasil terurai. */
export function uraiKontrak(n: NilaiKontrak, perluKamar = true): KontrakTerurai | string {
  if (perluKamar && !n.roomId) return 'Pilih kamar terlebih dulu.'
  if (!n.tanggalMulai) return 'Tanggal masuk wajib diisi.'
  if (n.tanggalSelesai && n.tanggalSelesai < n.tanggalMulai) {
    return 'Tanggal selesai tidak boleh sebelum tanggal masuk.'
  }
  const harga = angka(n.harga)
  if (harga === null || harga <= 0) return 'Harga sewa per bulan wajib diisi.'
  return {
    roomId: n.roomId,
    tanggalMulai: n.tanggalMulai,
    tanggalSelesai: n.tanggalSelesai || null,
    hargaBulanan: harga,
    deposit: angka(n.deposit) ?? 0,
  }
}

/** Peta room_id -> kontrak aktif. */
export function petaKontrakAktif(kontrak: Lease[]): Map<string, Lease> {
  const peta = new Map<string, Lease>()
  for (const k of kontrak) {
    if (k.status === 'aktif') peta.set(k.room_id, k)
  }
  return peta
}

/** Peta tenant_id -> kontrak aktif, atau kontrak terbaru bila tidak ada yang aktif. Kontrak harus terurut terbaru dulu. */
export function petaKontrakPenghuni(kontrak: Lease[]): Map<string, Lease> {
  const peta = new Map<string, Lease>()
  for (const k of kontrak) {
    const ada = peta.get(k.tenant_id)
    if (!ada || (k.status === 'aktif' && ada.status !== 'aktif')) peta.set(k.tenant_id, k)
  }
  return peta
}
