const ZONA = 'Asia/Jakarta'

/** Tanggal (YYYY-MM-DD) di zona WIB dari waktu apa pun. */
export function tanggalWIB(waktu: Date | string = new Date()): string {
  const d = typeof waktu === 'string' ? new Date(waktu) : waktu
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

/** Bulan (YYYY-MM) di zona WIB. */
export function bulanWIB(waktu?: Date | string): string {
  return tanggalWIB(waktu).slice(0, 7)
}

/** Hari Senin (YYYY-MM-DD) pada pekan dari tanggal murni YYYY-MM-DD. */
export function awalPekan(tanggal: string): string {
  const d = new Date(`${tanggal}T00:00:00Z`)
  const mundur = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - mundur)
  return d.toISOString().slice(0, 10)
}
