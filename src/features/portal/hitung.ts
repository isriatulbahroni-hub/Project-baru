import type { TagihanSaya } from './tipe'

/** Ringkasan tagihan yang belum lunas. Tagihan dengan jatuh tempo paling awal menjadi `berikutnya`. */
export function ringkasTagihan(tagihan: TagihanSaya[]): {
  totalSisa: number
  jumlahBelumLunas: number
  berikutnya: TagihanSaya | null
} {
  const belumLunas = tagihan
    .filter((t) => t.status === 'belum_bayar' || t.status === 'sebagian')
    .sort((a, b) => (a.jatuhTempo < b.jatuhTempo ? -1 : a.jatuhTempo > b.jatuhTempo ? 1 : 0))
  return {
    totalSisa: belumLunas.reduce((jumlah, t) => jumlah + t.sisa, 0),
    jumlahBelumLunas: belumLunas.length,
    berikutnya: belumLunas.at(0) ?? null,
  }
}
