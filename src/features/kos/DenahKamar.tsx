import { useState } from 'react'
import { formatRupiah, formatTanggal } from '../../lib/format'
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

/** Kontrak dianggap hampir habis bila sisa hari kurang dari atau sama dengan ini. */
const AMBANG_HAMPIR_HABIS = 30

/** Selisih hari dari hari ini ke tanggal selesai (YYYY-MM-DD). Negatif bila sudah lewat; null bila kontrak tanpa tanggal selesai. */
function sisaHari(selesai: string | null): number | null {
  if (!selesai) return null
  const [t, b, h] = selesai.split('-').map(Number)
  if (!t || !b || !h) return null
  const akhir = Date.UTC(t, b - 1, h)
  const sekarang = new Date()
  const hariIni = Date.UTC(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate())
  return Math.round((akhir - hariIni) / 86_400_000)
}

function teksPeringatan(selesai: string, sisa: number): string {
  if (sisa < 0) return 'Kontrak sudah lewat'
  if (sisa === 0) return 'Berakhir hari ini'
  return `Berakhir ${formatTanggal(selesai, { day: 'numeric', month: 'short', timeZone: 'UTC' })}`
}

/** Denah: grid kartu kamar dikelompokkan per lantai. Status ditandai garis warna dan lencana; kontrak yang hampir habis diberi penanda kuning. */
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

  function peringatanKontrak(k: Room): string | null {
    if (k.status !== 'terisi') return null
    const selesai = aktifPerKamar.get(k.id)?.tanggal_selesai ?? null
    const sisa = sisaHari(selesai)
    if (selesai === null || sisa === null || sisa > AMBANG_HAMPIR_HABIS) return null
    return teksPeringatan(selesai, sisa)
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
      <div className="kos-chip-baris gulung-x" role="group" aria-label="Saring status kamar">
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
            {daftar.map((k) => {
              const peringatan = peringatanKontrak(k)
              return (
                <button
                  type="button"
                  key={k.id}
                  className={`kos-kartu kos-kartu--${k.status}`}
                  onClick={() => onBuka({ jenis: 'detailKamar', roomId: k.id })}
                >
                  <span className="kos-kartu__atas">
                    <span className="kos-kartu__kode">{k.kode}</span>
                    <span className={`kos-lencana kos-lencana--${k.status}`}>{LABEL_STATUS_KAMAR[k.status]}</span>
                  </span>
                  <span className="kos-kartu__info">
                    {k.status === 'terisi' ? (namaPenghuni(k) ?? 'Terisi') : LABEL_STATUS_KAMAR[k.status]}
                  </span>
                  <span className="kos-kartu__harga">{formatRupiah(k.harga_bulanan).replace(/ /g, '\u00A0')}</span>
                  {peringatan ? <span className="kos-kartu__peringatan">{peringatan}</span> : null}
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
