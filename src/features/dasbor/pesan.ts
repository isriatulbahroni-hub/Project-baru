import { formatRupiah } from '../../lib/format'
import { tautanWhatsApp } from '../../lib/whatsapp'
import { namaBulan, tglPendek } from './tanggal'
import type { BarisTelat } from './tipe'

/** Isi pesan penagihan sopan untuk satu tagihan yang telat. */
export function pesanPengingatTagihan(t: BarisTelat, namaKos: string): string {
  const kamar = t.kodeKamar ? ` kamar ${t.kodeKamar}` : ''
  return [
    `Halo ${t.namaPenghuni},`,
    `Kami dari ${namaKos} mengingatkan bahwa tagihan${kamar} untuk ${namaBulan(t.periode)} sebesar ${formatRupiah(t.sisa)} sudah melewati jatuh tempo (${tglPendek(t.jatuhTempo)}), telat ${t.hariTelat} hari.`,
    'Mohon segera diselesaikan ya. Abaikan pesan ini bila Anda sudah membayar. Terima kasih.',
  ].join('\n\n')
}

/** Tautan WhatsApp berisi pengingat untuk penghuni itu; null bila tidak ada nomor HP yang valid. */
export function tautanPengingat(t: BarisTelat, namaKos: string): string | null {
  return tautanWhatsApp(t.noHp, pesanPengingatTagihan(t, namaKos))
}
