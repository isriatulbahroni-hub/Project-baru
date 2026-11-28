import { formatRupiah } from '../../lib/format'
import type { Room } from '../../lib/types'
import type { NilaiKontrak } from './tipe'

interface Props {
  nilai: NilaiKontrak
  onUbah: (perubahan: Partial<NilaiKontrak>) => void
  /** Kamar yang boleh dipilih (hanya yang kosong). */
  kamarKosong?: Room[]
  /** Kunci pilihan kamar (misalnya check-in dari kartu kamar). */
  kamarTerkunci?: boolean
  /** Sembunyikan pilihan kamar (saat mengubah kontrak yang sudah ada). */
  tanpaKamar?: boolean
}

/** Kumpulan isian kontrak sewa: kamar, tanggal masuk/selesai, harga, deposit. Dipakai bersama oleh beberapa form. */
export default function BidangKontrak({ nilai, onUbah, kamarKosong = [], kamarTerkunci, tanpaKamar }: Props) {
  return (
    <>
      {!tanpaKamar && (
        <label>
          Kamar
          <select
            value={nilai.roomId}
            disabled={kamarTerkunci}
            onChange={(e) => {
              const dipilih = kamarKosong.find((k) => k.id === e.target.value)
              onUbah(
                dipilih
                  ? { roomId: dipilih.id, harga: String(dipilih.harga_bulanan) }
                  : { roomId: e.target.value },
              )
            }}
          >
            <option value="">Pilih kamar kosong…</option>
            {kamarKosong.map((k) => (
              <option key={k.id} value={k.id}>
                {k.kode} · {formatRupiah(k.harga_bulanan)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Tanggal masuk
        <input
          type="date"
          value={nilai.tanggalMulai}
          onChange={(e) => onUbah({ tanggalMulai: e.target.value })}
          required
        />
      </label>
      <label>
        Tanggal selesai kontrak (opsional)
        <input
          type="date"
          value={nilai.tanggalSelesai}
          min={nilai.tanggalMulai || undefined}
          onChange={(e) => onUbah({ tanggalSelesai: e.target.value })}
        />
      </label>
      <label>
        Harga sewa per bulan (Rp)
        <input
          inputMode="numeric"
          value={nilai.harga}
          onChange={(e) => onUbah({ harga: e.target.value })}
          placeholder="Contoh: 1500000"
        />
      </label>
      <label>
        Deposit (Rp)
        <input
          inputMode="numeric"
          value={nilai.deposit}
          onChange={(e) => onUbah({ deposit: e.target.value })}
          placeholder="0"
        />
      </label>
    </>
  )
}
