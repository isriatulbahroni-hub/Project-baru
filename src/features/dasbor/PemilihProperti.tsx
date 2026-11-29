import { SEMUA } from './hooks'
import type { Properti } from './tipe'

interface Props {
  properti: Properti[]
  nilai: string
  onUbah: (nilai: string) => void
}

/**
 * Pemilih properti sementara milik dasbor. Ganti dengan komponen pemilih dari Claude 2 setelah merge
 * (antarmukanya sengaja sederhana: daftar properti, nilai terpilih, callback).
 */
export default function PemilihProperti({ properti, nilai, onUbah }: Props) {
  if (properti.length <= 1) return <p className="dasbor-info dasbor-properti-tunggal">{properti[0]?.nama}</p>
  return (
    <label className="dasbor-properti">
      <span>Properti</span>
      <select value={nilai} onChange={(e) => onUbah(e.target.value)}>
        <option value={SEMUA}>Semua properti ({properti.length})</option>
        {properti.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nama}
          </option>
        ))}
      </select>
    </label>
  )
}
