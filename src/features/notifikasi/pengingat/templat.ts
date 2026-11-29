import { formatRupiah, formatTanggal } from '../../../lib/format'
import type { TagihanPenghuni } from '../tipe'

export const VARIABEL_TEMPLAT = ['nama', 'kos', 'kamar', 'periode', 'jumlah', 'sisa', 'jatuh_tempo'] as const

export const TEMPLAT_BAWAAN = [
  'Halo {nama}, ini pengingat dari {kos}.',
  'Tagihan kamar {kamar} periode {periode} tersisa {sisa}, jatuh tempo {jatuh_tempo}.',
  'Mohon dibayar ya. Terima kasih 🙏',
].join('\n')

/** Ganti {variabel} dengan nilainya; variabel yang tidak dikenal dibiarkan apa adanya. */
export function isiTemplat(templat: string, data: Record<string, string>): string {
  return templat.replace(/\{(\w+)\}/g, (utuh: string, kunci: string) =>
    Object.prototype.hasOwnProperty.call(data, kunci) ? data[kunci] : utuh,
  )
}

const WAKTU_UTC = { timeZone: 'UTC' } as const

export function dataDariTagihan(t: TagihanPenghuni, namaKos: string): Record<string, string> {
  return {
    nama: t.namaPenghuni,
    kos: namaKos,
    kamar: t.kodeKamar ?? '-',
    periode: formatTanggal(t.periode, { month: 'long', year: 'numeric', ...WAKTU_UTC }),
    jumlah: formatRupiah(t.jumlah),
    sisa: formatRupiah(t.sisa),
    jatuh_tempo: formatTanggal(t.jatuhTempo, { day: 'numeric', month: 'long', year: 'numeric', ...WAKTU_UTC }),
  }
}

// Templat disimpan per kampung di perangkat ini (localStorage).
const kunciTemplat = (kampungId: string) => `km:templat-pengingat:${kampungId}`

export function bacaTemplat(kampungId: string): string {
  try {
    return localStorage.getItem(kunciTemplat(kampungId)) || TEMPLAT_BAWAAN
  } catch {
    return TEMPLAT_BAWAAN
  }
}

export function simpanTemplat(kampungId: string, templat: string): boolean {
  try {
    localStorage.setItem(kunciTemplat(kampungId), templat)
    return true
  } catch {
    return false
  }
}

export function hapusTemplat(kampungId: string): void {
  try {
    localStorage.removeItem(kunciTemplat(kampungId))
  } catch {
    /* penyimpanan tidak tersedia: abaikan */
  }
}
