import { tanggalWIB } from './tanggal'
import type { PembayaranGame, TagihanGame } from './tipe'

/** Tanggal (WIB) saat total pembayaran pertama kali mencapai jumlah tagihan; null bila belum lunas. */
export function tanggalLunas(jumlahTagihan: number, pembayaran: PembayaranGame[]): string | null {
  const urut = [...pembayaran].sort((a, b) => Date.parse(a.dibayarPada) - Date.parse(b.dibayarPada))
  let total = 0
  for (const p of urut) {
    total += p.jumlah
    if (total >= jumlahTagihan) return tanggalWIB(p.dibayarPada)
  }
  return null
}

export interface TagihanLunas {
  tagihan: TagihanGame
  /** YYYY-MM-DD (WIB) */
  lunasPada: string
  /** Lunas pada atau sebelum jatuh tempo. */
  tepatWaktu: boolean
}

/** Tagihan berstatus lunas beserta tanggal pelunasan dan ketepatannya. Hanya membaca data. */
export function rincianLunas(tagihan: TagihanGame[], pembayaran: PembayaranGame[]): TagihanLunas[] {
  const perTagihan = new Map<string, PembayaranGame[]>()
  for (const p of pembayaran) {
    const daftar = perTagihan.get(p.invoiceId) ?? []
    daftar.push(p)
    perTagihan.set(p.invoiceId, daftar)
  }

  const hasil: TagihanLunas[] = []
  for (const t of tagihan) {
    if (t.status !== 'lunas' || t.jumlah <= 0) continue
    const lunasPada = tanggalLunas(t.jumlah, perTagihan.get(t.id) ?? [])
    if (!lunasPada) continue
    hasil.push({ tagihan: t, lunasPada, tepatWaktu: lunasPada <= t.jatuhTempo })
  }
  return hasil
}
