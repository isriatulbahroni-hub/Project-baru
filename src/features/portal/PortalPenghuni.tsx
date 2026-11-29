import { Link } from 'react-router-dom'
import { formatRupiah } from '../../lib/format'
import { namaBulan, tglDariWaktu, tglPendek } from '../../lib/tanggal'
import type { StatusPerawatan, StatusTagihan } from '../../lib/types'
import { KirimBukti } from '../bukti'
import { CaraBayar } from '../infobayar'
import { usePortal } from './hooks'
import type { TagihanSaya } from './tipe'
import './portal.css'

const LABEL_PERBAIKAN: Record<StatusPerawatan, string> = {
  baru: 'Baru',
  diproses: 'Diproses',
  selesai: 'Selesai',
  ditolak: 'Ditolak',
}

const LABEL_TAGIHAN: Record<StatusTagihan, string> = {
  belum_bayar: 'Belum bayar',
  sebagian: 'Sebagian',
  lunas: 'Lunas',
  dibatalkan: 'Dibatalkan',
}

function teksJatuhTempo(t: TagihanSaya): string {
  if (t.hariKeJatuhTempo < 0) return `Telat ${Math.abs(t.hariKeJatuhTempo)} hari`
  if (t.hariKeJatuhTempo === 0) return 'Jatuh tempo hari ini'
  return `${t.hariKeJatuhTempo} hari lagi`
}

/** Beranda penghuni. Tidak menampilkan apa pun untuk pengguna yang bukan penghuni aktif. */
export default function PortalPenghuni() {
  const { data, loading, error } = usePortal()

  if (loading) return <p className="portal-info">Memuat...</p>
  if (error) return <p className="alert alert--error">{error}</p>
  if (!data) return null

  const berikutnya = data.tagihanBerikutnya
  const telat = berikutnya?.telat ?? false
  const pesanKonfirmasi = berikutnya
    ? `Halo, saya ${data.namaPenghuni}${data.kodeKamar ? ` (kamar ${data.kodeKamar})` : ''}. Saya sudah membayar tagihan kos ${namaBulan(berikutnya.periode)}. Berikut bukti pembayarannya.`
    : undefined

  return (
    <section className="portal" aria-label="Beranda penghuni">
      <div className="portal-sapa">
        <strong>Halo, {data.namaPenghuni}</strong>
        <span>
          {data.kodeKamar ? `Kamar ${data.kodeKamar}` : 'Belum ada kamar'}, {data.namaKos}
        </span>
      </div>

      <div className={`portal-tagihan${berikutnya ? (telat ? ' portal-tagihan--awas' : '') : ' portal-tagihan--baik'}`}>
        {berikutnya ? (
          <>
            <span className="portal-tagihan__judul">Tagihan yang harus dibayar</span>
            <strong className="portal-tagihan__nilai">{formatRupiah(data.totalSisa)}</strong>
            <span className="portal-tagihan__catatan">
              {namaBulan(berikutnya.periode)}, jatuh tempo {tglPendek(berikutnya.jatuhTempo)} ({teksJatuhTempo(berikutnya)})
            </span>
            {data.jumlahBelumLunas > 1 ? (
              <span className="portal-tagihan__catatan">{data.jumlahBelumLunas} tagihan belum lunas</span>
            ) : null}
          </>
        ) : (
          <>
            <span className="portal-tagihan__judul">Tagihan</span>
            <strong className="portal-tagihan__nilai">Lunas semua</strong>
            <span className="portal-tagihan__catatan">Tidak ada tagihan yang menunggu. Terima kasih sudah tertib.</span>
          </>
        )}
        <Link to="/tagihan" className="portal-tautan">
          Lihat semua tagihan
        </Link>
      </div>

      {berikutnya ? <CaraBayar kampungId={data.kampungId} pesanKonfirmasi={pesanKonfirmasi} /> : null}

      {berikutnya ? <KirimBukti invoiceId={berikutnya.id} /> : null}

      {data.kontrakSelesai && data.sisaHariKontrak !== null ? (
        <div className="portal-blok">
          <h2 className="portal-judul">Kontrak</h2>
          <p className="portal-info">
            {data.hargaBulanan !== null ? `${formatRupiah(data.hargaBulanan)} per bulan. ` : ''}
            Berakhir {tglPendek(data.kontrakSelesai)}
            {data.sisaHariKontrak >= 0 ? ` (${data.sisaHariKontrak} hari lagi).` : ' (sudah lewat).'}
          </p>
        </div>
      ) : null}

      {data.riwayat.length > 0 ? (
        <div className="portal-blok">
          <h2 className="portal-judul">Riwayat tagihan</h2>
          <ul className="portal-daftar">
            {data.riwayat.map((t) => (
              <li key={t.id}>
                <span>
                  <strong>{namaBulan(t.periode)}</strong>
                  <small>{LABEL_TAGIHAN[t.status]}</small>
                </span>
                <span className="portal-daftar__nilai">{formatRupiah(t.jumlah)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="portal-blok">
        <h2 className="portal-judul">
          Pengumuman <Link to="/notifikasi">Lihat semua</Link>
        </h2>
        {data.pengumuman.length === 0 ? <p className="portal-info">Belum ada pengumuman.</p> : null}
        <ul className="portal-daftar">
          {data.pengumuman.map((p) => (
            <li key={p.id}>
              <span>
                <strong>{p.judul}</strong>
                <small className="portal-ringkas">{p.isi}</small>
              </span>
              <span className="portal-daftar__nilai">
                <small>{tglDariWaktu(p.dibuat)}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="portal-blok">
        <h2 className="portal-judul">
          Laporan perbaikan saya <Link to="/notifikasi">Laporkan masalah</Link>
        </h2>
        {data.perbaikan.length === 0 ? (
          <p className="portal-info">Belum ada laporan. Ada yang rusak di kamar? Laporkan lewat tautan di atas.</p>
        ) : null}
        <ul className="portal-daftar">
          {data.perbaikan.map((r) => (
            <li key={r.id}>
              <span>
                <strong>{r.judul}</strong>
                <small>{tglDariWaktu(r.dibuat)}</small>
              </span>
              <span className={`portal-label portal-label--${r.status}`}>{LABEL_PERBAIKAN[r.status]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
