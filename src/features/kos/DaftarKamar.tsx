import { formatRupiah } from '../../lib/format'
import type { Room } from '../../lib/types'
import Lencana from './Lencana'
import type { SheetState } from './tipe'
import { LABEL_STATUS_KAMAR, daftarFasilitas } from './util'

interface Props {
  kamar: Room[]
  onBuka: (s: SheetState) => void
}

/** Daftar kamar untuk kelola data (tambah, ubah, hapus lewat panel detail). */
export default function DaftarKamar({ kamar, onBuka }: Props) {
  if (kamar.length === 0) {
    return (
      <div className="kos-kosong">
        <p>Belum ada kamar.</p>
        <p className="kos-teks-kecil">Tambah kamar pertama lewat tombol di atas.</p>
      </div>
    )
  }

  return (
    <ul className="kos-daftar">
      {kamar.map((k) => {
        const fasilitas = daftarFasilitas(k.fasilitas)
        return (
          <li key={k.id}>
            <button
              type="button"
              className="kos-baris"
              onClick={() => onBuka({ jenis: 'detailKamar', roomId: k.id })}
            >
              <span className="kos-baris__utama">
                <strong>Kamar {k.kode}</strong>
                <span className="kos-teks-kecil">
                  {formatRupiah(k.harga_bulanan)} / bulan
                  {fasilitas.length > 0 && ` · ${fasilitas.slice(0, 3).join(', ')}${fasilitas.length > 3 ? '…' : ''}`}
                </span>
              </span>
              <Lencana gaya={k.status} teks={LABEL_STATUS_KAMAR[k.status]} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
