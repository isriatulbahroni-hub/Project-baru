/** Format rupiah Indonesia: 1500000 -> "Rp 1.500.000" */
export function formatRupiah(nilai: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  })
    .format(nilai)
    .replace(/\u00A0/g, ' ')
}

/** Format tanggal Indonesia: "28 November 2026" */
export function formatTanggal(
  tanggal: Date | string,
  opsi: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string {
  const d = typeof tanggal === 'string' ? new Date(tanggal) : tanggal
  return new Intl.DateTimeFormat('id-ID', opsi).format(d)
}
