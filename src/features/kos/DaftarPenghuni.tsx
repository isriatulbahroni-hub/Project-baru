import { useState } from 'react'
import { formatTanggal } from '../../lib/format'
import type { Lease, Room, Tenant } from '../../lib/types'
import Lencana from './Lencana'
import type { SheetState } from './tipe'
import { LABEL_STATUS_PENGHUNI, petaKontrakPenghuni } from './util'

interface Props {
  penghuni: Tenant[]
  kamar: Room[]
  kontrak: Lease[]
  onBuka: (s: SheetState) => void
}

type Filter = 'aktif' | 'keluar' | 'semua'

export default function DaftarPenghuni({ penghuni, kamar, kontrak, onBuka }: Props) {
  const [filter, setFilter] = useState<Filter>('aktif')
  const [cari, setCari] = useState('')

  const kamarPerId = new Map(kamar.map((k) => [k.id, k]))
  const kontrakPerPenghuni = petaKontrakPenghuni(kontrak)
  const kata = cari.trim().toLowerCase()

  const tampil = penghuni.filter((p) => {
    if (filter !== 'semua' && p.status !== filter) return false
    if (!kata) return true
    return p.nama.toLowerCase().includes(kata) || (p.no_hp ?? '').includes(kata)
  })

  const pilihanFilter: { nilai: Filter; label: string }[] = [
    { nilai: 'aktif', label: 'Aktif' },
    { nilai: 'keluar', label: 'Sudah keluar' },
    { nilai: 'semua', label: 'Semua' },
  ]

  if (penghuni.length === 0) {
    return (
      <div className="kos-kosong">
        <p>Belum ada penghuni.</p>
        <p className="kos-teks-kecil">Tambah penghuni lewat tombol di atas.</p>
      </div>
    )
  }

  return (
    <div>
      <input
        className="kos-cari"
        type="search"
        value={cari}
        onChange={(e) => setCari(e.target.value)}
        placeholder="Cari nama atau nomor WhatsApp"
        aria-label="Cari penghuni"
      />
      <div className="kos-chip-baris" role="group" aria-label="Saring status penghuni">
        {pilihanFilter.map((p) => (
          <button
            type="button"
            key={p.nilai}
            className={`kos-chip${filter === p.nilai ? ' is-aktif' : ''}`}
            aria-pressed={filter === p.nilai}
            onClick={() => setFilter(p.nilai)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {tampil.length === 0 ? (
        <p className="kos-teks-kecil">Tidak ada penghuni yang cocok.</p>
      ) : (
        <ul className="kos-daftar">
          {tampil.map((p) => {
            const lease = kontrakPerPenghuni.get(p.id)
            const ruang = p.status === 'aktif' && p.room_id ? kamarPerId.get(p.room_id) : undefined
            const keterangan = ruang
              ? `Kamar ${ruang.kode}${lease ? ` · masuk ${formatTanggal(lease.tanggal_mulai)}` : ''}`
              : p.status === 'aktif'
                ? 'Belum punya kamar'
                : lease?.tanggal_selesai
                  ? `Keluar ${formatTanggal(lease.tanggal_selesai)}`
                  : 'Sudah keluar'
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className="kos-baris"
                  onClick={() => onBuka({ jenis: 'detailPenghuni', tenantId: p.id })}
                >
                  <span className="kos-baris__utama">
                    <strong>{p.nama}</strong>
                    <span className="kos-teks-kecil">{keterangan}</span>
                  </span>
                  <Lencana gaya={p.status} teks={LABEL_STATUS_PENGHUNI[p.status]} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
