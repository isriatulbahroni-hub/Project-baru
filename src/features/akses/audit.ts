/**
 * Bahasa Indonesia untuk baris audit_logs. Berkas ini sengaja tidak mengimpor modul lain agar bisa dites
 * langsung dengan `node --test`.
 */

export type AksiAudit = 'INSERT' | 'UPDATE' | 'DELETE'

export interface BarisAudit {
  id: number
  tabel: string
  aksi: AksiAudit
  barisId: string | null
  dataLama: Record<string, unknown> | null
  dataBaru: Record<string, unknown> | null
  diubahOleh: string | null
  waktu: string
}

export const LABEL_TABEL: Record<string, string> = {
  rooms: 'Kamar',
  leases: 'Kontrak',
  invoices: 'Tagihan',
  payments: 'Pembayaran',
  tenants: 'Penghuni',
  deposits: 'Deposit',
  lease_extensions: 'Perpanjangan kontrak',
  lease_room_moves: 'Pindah kamar',
  tenant_details: 'Data penghuni',
  expenses: 'Pengeluaran',
  refunds: 'Refund',
  room_harga_periode: 'Harga per periode',
  maintenance_tickets: 'Tiket perawatan',
  inventory_items: 'Inventaris',
  meter_tariffs: 'Tarif meter',
  meter_readings: 'Pembacaan meter',
}

export const LABEL_AKSI: Record<AksiAudit, string> = {
  INSERT: 'Menambah',
  UPDATE: 'Mengubah',
  DELETE: 'Menghapus',
}

export function labelTabel(tabel: string): string {
  return LABEL_TABEL[tabel] ?? tabel
}

const MAKS_NILAI = 40

/** Nilai kolom jadi teks pendek yang aman ditampilkan. */
export function teksNilai(nilai: unknown): string {
  if (nilai === null || nilai === undefined || nilai === '') return 'kosong'
  if (typeof nilai === 'boolean') return nilai ? 'ya' : 'tidak'
  const teks = typeof nilai === 'object' ? JSON.stringify(nilai) : String(nilai)
  return teks.length > MAKS_NILAI ? teks.slice(0, MAKS_NILAI - 1) + '…' : teks
}

const KOLOM_DISEMBUNYIKAN = new Set(['id', 'kampung_id', 'created_at', 'updated_at'])

/**
 * Ringkasan perubahan satu baris, paling banyak `maks` baris teks.
 * UPDATE: "kolom: lama → baru". INSERT/DELETE: beberapa kolom pertama yang berisi.
 */
export function ringkasPerubahan(baris: Pick<BarisAudit, 'aksi' | 'dataLama' | 'dataBaru'>, maks = 3): string[] {
  const hasil: string[] = []
  if (baris.aksi === 'UPDATE') {
    const baru = baris.dataBaru ?? {}
    const lama = baris.dataLama ?? {}
    for (const kolom of Object.keys(baru)) {
      if (KOLOM_DISEMBUNYIKAN.has(kolom)) continue
      hasil.push(`${kolom}: ${teksNilai(lama[kolom])} → ${teksNilai(baru[kolom])}`)
    }
  } else {
    const sumber = (baris.aksi === 'INSERT' ? baris.dataBaru : baris.dataLama) ?? {}
    for (const [kolom, nilai] of Object.entries(sumber)) {
      if (KOLOM_DISEMBUNYIKAN.has(kolom) || nilai === null || nilai === '') continue
      hasil.push(`${kolom}: ${teksNilai(nilai)}`)
    }
  }
  if (hasil.length <= maks) return hasil
  const sisa = hasil.length - maks
  return [...hasil.slice(0, maks), `+${sisa} kolom lain`]
}
