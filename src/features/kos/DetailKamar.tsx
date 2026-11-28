import { useState } from 'react'
import { formatRupiah, formatTanggal } from '../../lib/format'
import type { Lease, Room, Tenant } from '../../lib/types'
import { aturPerawatan, hapusKamar, pesanKos } from './api'
import Lencana from './Lencana'
import type { SheetState } from './tipe'
import { LABEL_STATUS_KAMAR, daftarFasilitas, linkWa, tampilWa } from './util'

interface Props {
  kamar: Room
  /** Kontrak aktif kamar ini, bila ada. */
  kontrak: Lease | undefined
  /** Penghuni aktif kamar ini, bila ada. */
  penghuni: Tenant | undefined
  onBuka: (s: SheetState) => void
  /** Dipanggil setelah perubahan berhasil: tutup panel dan muat ulang data. */
  onSelesai: () => void
}

export default function DetailKamar({ kamar, kontrak, penghuni, onBuka, onSelesai }: Props) {
  const [sibuk, setSibuk] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fasilitas = daftarFasilitas(kamar.fasilitas)

  async function jalankan(aksi: () => Promise<void>) {
    setSibuk(true)
    setError(null)
    try {
      await aksi()
      onSelesai()
    } catch (err) {
      setError(pesanKos(err))
    } finally {
      setSibuk(false)
    }
  }

  function hapus() {
    if (!window.confirm(`Hapus kamar ${kamar.kode}? Tindakan ini tidak bisa dibatalkan.`)) return
    void jalankan(() => hapusKamar(kamar))
  }

  return (
    <div className="kos-detail">
      <div className="kos-detail__atas">
        <h3>Kamar {kamar.kode}</h3>
        <Lencana gaya={kamar.status} teks={LABEL_STATUS_KAMAR[kamar.status]} />
      </div>

      <dl className="kos-info">
        <dt>Harga</dt>
        <dd>{formatRupiah(kamar.harga_bulanan)} / bulan</dd>
        <dt>Lantai</dt>
        <dd>{kamar.lantai ?? '-'}</dd>
        <dt>Fasilitas</dt>
        <dd>
          {fasilitas.length === 0 ? (
            '-'
          ) : (
            <span className="kos-chip-baris">
              {fasilitas.map((f) => (
                <span key={f} className="kos-chip kos-chip--statis">
                  {f}
                </span>
              ))}
            </span>
          )}
        </dd>
      </dl>

      {kamar.status === 'terisi' && (
        <section className="kos-kotak">
          <h4>Penghuni</h4>
          {penghuni ? (
            <dl className="kos-info">
              <dt>Nama</dt>
              <dd>{penghuni.nama}</dd>
              {penghuni.no_hp && (
                <>
                  <dt>WhatsApp</dt>
                  <dd>
                    <a href={linkWa(penghuni.no_hp)} target="_blank" rel="noreferrer">
                      {tampilWa(penghuni.no_hp)}
                    </a>
                  </dd>
                </>
              )}
              {kontrak && (
                <>
                  <dt>Masuk</dt>
                  <dd>{formatTanggal(kontrak.tanggal_mulai)}</dd>
                  <dt>Kontrak sampai</dt>
                  <dd>{kontrak.tanggal_selesai ? formatTanggal(kontrak.tanggal_selesai) : 'Tanpa batas'}</dd>
                  <dt>Sewa</dt>
                  <dd>{formatRupiah(kontrak.harga_bulanan)} / bulan</dd>
                  <dt>Deposit</dt>
                  <dd>{formatRupiah(kontrak.deposit)}</dd>
                </>
              )}
            </dl>
          ) : (
            <p className="kos-teks-kecil">Data penghuni tidak ditemukan.</p>
          )}
        </section>
      )}

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}

      <div className="kos-aksi">
        {kamar.status === 'kosong' && (
          <button
            type="button"
            className="btn"
            disabled={sibuk}
            onClick={() => onBuka({ jenis: 'checkIn', roomId: kamar.id })}
          >
            Check-in penghuni
          </button>
        )}
        {kamar.status === 'terisi' && kontrak && (
          <>
            <button
              type="button"
              className="btn"
              disabled={sibuk}
              onClick={() => onBuka({ jenis: 'checkOut', leaseId: kontrak.id })}
            >
              Check-out
            </button>
            <button
              type="button"
              className="btn btn--sekunder"
              disabled={sibuk}
              onClick={() => onBuka({ jenis: 'kontrak', leaseId: kontrak.id })}
            >
              Ubah kontrak
            </button>
          </>
        )}
        {kamar.status === 'kosong' && (
          <button
            type="button"
            className="btn btn--sekunder"
            disabled={sibuk}
            onClick={() => void jalankan(() => aturPerawatan(kamar, true))}
          >
            Tandai perawatan
          </button>
        )}
        {kamar.status === 'perawatan' && (
          <button
            type="button"
            className="btn"
            disabled={sibuk}
            onClick={() => void jalankan(() => aturPerawatan(kamar, false))}
          >
            Selesai perawatan
          </button>
        )}
        <button
          type="button"
          className="btn btn--sekunder"
          disabled={sibuk}
          onClick={() => onBuka({ jenis: 'formKamar', roomId: kamar.id })}
        >
          Ubah data kamar
        </button>
        {kamar.status !== 'terisi' && (
          <button type="button" className="btn btn--bahaya" disabled={sibuk} onClick={hapus}>
            Hapus kamar
          </button>
        )}
      </div>
    </div>
  )
}
