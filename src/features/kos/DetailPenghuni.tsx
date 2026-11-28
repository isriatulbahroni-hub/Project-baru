import { useState } from 'react'
import { formatRupiah, formatTanggal } from '../../lib/format'
import type { Lease, Room, Tenant } from '../../lib/types'
import { TagihanPenghuni } from '../tagihan'
import { hapusPenghuni, pesanKos } from './api'
import Lencana from './Lencana'
import type { SheetState } from './tipe'
import { LABEL_STATUS_KONTRAK, LABEL_STATUS_PENGHUNI, linkWa, tampilWa } from './util'

interface Props {
  penghuni: Tenant
  /** Semua kontrak penghuni ini, terbaru dulu. */
  kontrak: Lease[]
  kamarPerId: Map<string, Room>
  onBuka: (s: SheetState) => void
  onSelesai: () => void
}

export default function DetailPenghuni({ penghuni, kontrak, kamarPerId, onBuka, onSelesai }: Props) {
  const [sibuk, setSibuk] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const aktif = kontrak.find((k) => k.status === 'aktif')
  const kamar = aktif ? kamarPerId.get(aktif.room_id) : undefined
  const punyaKamar = penghuni.status === 'aktif' && Boolean(penghuni.room_id)

  async function hapus() {
    if (!window.confirm(`Hapus data ${penghuni.nama}? Tindakan ini tidak bisa dibatalkan.`)) return
    setSibuk(true)
    setError(null)
    try {
      await hapusPenghuni(penghuni)
      onSelesai()
    } catch (err) {
      setError(pesanKos(err))
    } finally {
      setSibuk(false)
    }
  }

  return (
    <div className="kos-detail">
      <div className="kos-detail__atas">
        <h3>{penghuni.nama}</h3>
        <Lencana gaya={penghuni.status} teks={LABEL_STATUS_PENGHUNI[penghuni.status]} />
      </div>

      <dl className="kos-info">
        <dt>WhatsApp</dt>
        <dd>
          {penghuni.no_hp ? (
            <a href={linkWa(penghuni.no_hp)} target="_blank" rel="noreferrer">
              {tampilWa(penghuni.no_hp)}
            </a>
          ) : (
            '-'
          )}
        </dd>
        <dt>Kamar</dt>
        <dd>{punyaKamar ? (kamar ? kamar.kode : '-') : 'Belum punya kamar'}</dd>
      </dl>

      <section className="kos-kotak">
        <h4>Riwayat kontrak</h4>
        {kontrak.length === 0 ? (
          <p className="kos-teks-kecil">Belum ada kontrak.</p>
        ) : (
          <ul className="kos-daftar kos-daftar--rapat">
            {kontrak.map((k) => (
              <li key={k.id} className="kos-riwayat">
                <span>
                  <strong>Kamar {kamarPerId.get(k.room_id)?.kode ?? '-'}</strong>
                  <span className="kos-teks-kecil">
                    {formatTanggal(k.tanggal_mulai)} –{' '}
                    {k.tanggal_selesai ? formatTanggal(k.tanggal_selesai) : 'sekarang'} ·{' '}
                    {formatRupiah(k.harga_bulanan)} / bulan
                  </span>
                </span>
                <Lencana gaya={k.status} teks={LABEL_STATUS_KONTRAK[k.status]} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <TagihanPenghuni
        kampungId={penghuni.kampung_id}
        tenantId={penghuni.id}
        namaPenghuni={penghuni.nama}
        kodeKamar={kamar?.kode ?? null}
      />

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}

      <div className="kos-aksi">
        {aktif ? (
          <>
            <button
              type="button"
              className="btn"
              disabled={sibuk}
              onClick={() => onBuka({ jenis: 'checkOut', leaseId: aktif.id })}
            >
              Check-out
            </button>
            <button
              type="button"
              className="btn btn--sekunder"
              disabled={sibuk}
              onClick={() => onBuka({ jenis: 'kontrak', leaseId: aktif.id })}
            >
              Ubah kontrak
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn"
            disabled={sibuk}
            onClick={() => onBuka({ jenis: 'checkIn', tenantId: penghuni.id })}
          >
            Check-in ke kamar
          </button>
        )}
        <button
          type="button"
          className="btn btn--sekunder"
          disabled={sibuk}
          onClick={() => onBuka({ jenis: 'formPenghuni', tenantId: penghuni.id })}
        >
          Ubah data penghuni
        </button>
        {!aktif && (
          <button type="button" className="btn btn--bahaya" disabled={sibuk} onClick={() => void hapus()}>
            Hapus penghuni
          </button>
        )}
      </div>
    </div>
  )
}
