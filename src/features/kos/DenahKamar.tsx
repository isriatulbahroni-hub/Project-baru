import { useState } from 'react'
import { formatRupiah } from '../../lib/format'
import type { Lease, Room, StatusKamar, Tenant } from '../../lib/types'
import type { SheetState } from './tipe'
import { LABEL_STATUS_KAMAR, petaKontrakAktif } from './util'

interface Props {
  kamar: Room[]
  penghuni: Tenant[]
  kontrak: Lease[]
  onBuka: (s: SheetState) => void
}

type Filter = StatusKamar | 'semua'

/** Denah: grid kartu kamar berwarna per status, dikelompokkan per lantai. Ketuk kartu untuk detail. */
export default function DenahKamar({ kamar, penghuni, kontrak, onBuka }: Props) {
  const [filter, setFilter] = useState<Filter>('semua')

  const aktifPerKamar = petaKontrakAktif(kontrak)
  const penghuniPerId = new Map(penghuni.map((p) => [p.id, p]))

  const jumlah: Record<StatusKamar, number> = { kosong: 0, terisi: 0, perawatan: 0 }
  for (const k of kamar) jumlah[k.status] += 1

  const tampil = kamar.filter((k) => filter === 'semua' || k.status === filter)
  const perLantai = new Map<number | null, Room[]>()
  for (const k of tampil) {
    const daftar = perLantai.get(k.lantai) ?? []
    daftar.push(k)
    perLantai.set(k.lantai, daftar)
  }
  const kelompok = [...perLantai.entries()].sort((a, b) => (a[0] ?? 999) - (b[0] ?? 999))

  function namaPenghuni(k: Room): string | null {
    const lease = aktifPerKamar.get(k.id)
    const dariKontrak = lease ? penghuniPerId.get(lease.tenant_id) : undefined
    const p =
      dariKontrak ?? penghuni.find((x) => x.room_id === k.id && x.status === 'aktif')
    return p?.nama ?? null
  }

  if (kamar.length === 0) {
    return (
      <div className="kos-kosong">
        <p>Belum ada kamar.</p>
        <p className="kos-teks-kecil">Tambah kamar pertama lewat tombol di atas.</p>
      </div>
    )
  }

  const pilihanFilter: { nilai: Filter; label: string }[] = [
    { nilai: 'semua', label: `Semua ${kamar.length}` },
    { nilai: 'kosong', label: `Kosong ${jumlah.kosong}` },
    { nilai: 'terisi', label: `Terisi ${jumlah.terisi}` },
    { nilai: 'perawatan', label: `Perawatan ${jumlah.perawatan}` },
  ]

  return (
    <div>
      <div className="kos-chip-baris" role="group" aria-label="Saring status kamar">
        {pilihanFilter.map((p) => (
          <button
            type="button"
            key={p.nilai}
            className={`kos-chip kos-chip--${p.nilai}${filter === p.nilai ? ' is-aktif' : ''}`}
            aria-pressed={filter === p.nilai}
            onClick={() => setFilter(p.nilai)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {kelompok.length === 0 && <p className="kos-teks-kecil">Tidak ada kamar dengan status ini.</p>}

      {kelompok.map(([lantai, daftar]) => (
        <section key={lantai ?? 'tanpa-lantai'} className="kos-lantai">
          <h3>{lantai === null ? 'Tanpa lantai' : `Lantai ${lantai}`}</h3>
          <div className="kos-grid">
            {daftar.map((k) => (
              <button
                type="button"
                key={k.id}
                className={`kos-kartu kos-kartu--${k.status}`}
                onClick={() => onBuka({ jenis: 'detailKamar', roomId: k.id })}
              >
                <span className="kos-kartu__kode">{k.kode}</span>
                <span className="kos-kartu__info">
                  {k.status === 'terisi' ? (namaPenghuni(k) ?? 'Terisi') : LABEL_STATUS_KAMAR[k.status]}
                </span>
                <span className="kos-kartu__harga">{formatRupiah(k.harga_bulanan)}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
