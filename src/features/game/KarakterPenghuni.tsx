import type { Suasana } from './tipe'

const WARNA: Record<Suasana, string> = { senang: '#fde68a', netral: '#e5e7eb', murung: '#fecaca' }
const MULUT: Record<Suasana, string> = {
  senang: 'M15 29 Q24 38 33 29',
  netral: 'M16 31 L32 31',
  murung: 'M15 35 Q24 26 33 35',
}
const LABEL: Record<Suasana, string> = { senang: 'senang', netral: 'biasa saja', murung: 'murung' }

interface Props {
  suasana: Suasana
  /** Lebar dan tinggi dalam piksel. */
  ukuran?: number
  nama?: string
}

/** Karakter penghuni berbentuk wajah SVG; ekspresinya mengikuti status bayar. */
export default function KarakterPenghuni({ suasana, ukuran = 48, nama }: Props) {
  const deskripsi = nama ? `${nama} tampak ${LABEL[suasana]}` : `Penghuni tampak ${LABEL[suasana]}`
  return (
    <svg viewBox="0 0 48 48" width={ukuran} height={ukuran} role="img" aria-label={deskripsi}>
      <title>{deskripsi}</title>
      <circle cx="24" cy="24" r="21" fill={WARNA[suasana]} stroke="#6b7280" strokeWidth="1.5" />
      <circle cx="17" cy="20" r="2.4" fill="#1f2937" />
      <circle cx="31" cy="20" r="2.4" fill="#1f2937" />
      {suasana === 'murung' && (
        <path d="M12 14 L21 17 M36 14 L27 17" fill="none" stroke="#1f2937" strokeWidth="2" strokeLinecap="round" />
      )}
      <path d={MULUT[suasana]} fill="none" stroke="#1f2937" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
