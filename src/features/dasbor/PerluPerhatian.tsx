import { Link } from 'react-router-dom'
import { formatRupiah } from '../../lib/format'
import { tautanPengingat } from './pesan'
import { tglDariWaktu, tglPendek } from './tanggal'
import type { IzinDasbor, RingkasanDasbor } from './tipe'

interface Props {
  ringkasan: RingkasanDasbor
  izin: IzinDasbor
  namaProperti: (kampungId: string) => string
}

function Kamar({ kode }: { kode: string | null }) {
  return <>{kode ? `Kamar ${kode}` : 'Tanpa kamar'}</>
}

function Aksi({ ke, label, tampil }: { ke: string; label: string; tampil: boolean }) {
  return tampil ? (
    <Link className="dasbor-aksi" to={ke}>
      {label}
    </Link>
  ) : null
}

/** Blok "Hari ini perlu perhatian": tiap baris punya tombol tindakan langsung ke halaman terkait (kecuali peran hanya baca). */
export default function PerluPerhatian({ ringkasan: r, izin, namaProperti }: Props) {
  const adaTelat = r.jumlahTelat > 0
  const adaKontrak = r.kontrak.h30 > 0
  const adaKosong = r.kamarKosongLama.jumlah > 0
  const adaBukti = r.buktiMenunggu.jumlah > 0
  const adaTiket = (r.tiketTerlambat ?? 0) > 0
  const semuaBeres = !adaTelat && !adaKontrak && !adaKosong && !adaBukti && !adaTiket

  return (
    <div className="dasbor-blok">
      <h2 className="dasbor-judul">Hari ini perlu perhatian</h2>
      {semuaBeres ? <p className="dasbor-info">Semua beres. Tidak ada yang perlu ditindak.</p> : null}

      {adaBukti ? (
        <div className="dasbor-grup">
          <h3 className="dasbor-subjudul">Bukti transfer menunggu ({r.buktiMenunggu.jumlah})</h3>
          <ul className="dasbor-daftar">
            {r.buktiMenunggu.daftar.map((b) => (
              <li key={b.id}>
                <span>
                  <strong>{b.namaPenghuni}</strong>
                  <small>Diajukan {tglDariWaktu(b.diajukanPada)}</small>
                </span>
                <span className="dasbor-daftar__nilai">
                  {formatRupiah(b.jumlahKlaim)}
                  <Aksi ke="/tagihan" label="Tinjau" tampil={izin.tindakan} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {adaTelat ? (
        <div className="dasbor-grup">
          <h3 className="dasbor-subjudul">Tunggakan ({r.jumlahTelat} tagihan)</h3>
          <ul className="dasbor-daftar">
            {r.telat.map((t) => {
              const tautanWa = izin.tindakan ? tautanPengingat(t, namaProperti(t.kampungId)) : null
              return (
                <li key={t.id}>
                  <span>
                    <strong>{t.namaPenghuni}</strong>
                    <small>
                      <Kamar kode={t.kodeKamar} />, telat {t.hariTelat} hari
                    </small>
                  </span>
                  <span className="dasbor-daftar__nilai dasbor-daftar__nilai--awas">
                    {formatRupiah(t.sisa)}
                    {tautanWa ? (
                      <a className="dasbor-wa" href={tautanWa} target="_blank" rel="noopener noreferrer">
                        Ingatkan via WA
                      </a>
                    ) : izin.tindakan ? (
                      <small>Nomor HP belum ada</small>
                    ) : null}
                    <Aksi ke="/tagihan" label="Buka tagihan" tampil={izin.tindakan} />
                  </span>
                </li>
              )
            })}
          </ul>
          {r.jumlahTelat > r.telat.length ? (
            <p className="dasbor-info">dan {r.jumlahTelat - r.telat.length} tagihan telat lainnya</p>
          ) : null}
        </div>
      ) : null}

      {adaKontrak ? (
        <div className="dasbor-grup">
          <h3 className="dasbor-subjudul">Kontrak segera habis</h3>
          <div className="dasbor-chip-baris" aria-label="Jumlah kontrak menurut sisa hari">
            <span className={`dasbor-chip${r.kontrak.h7 > 0 ? ' dasbor-chip--awas' : ''}`}>7 hari: {r.kontrak.h7}</span>
            <span className="dasbor-chip">14 hari: {r.kontrak.h14}</span>
            <span className="dasbor-chip">30 hari: {r.kontrak.h30}</span>
          </div>
          <ul className="dasbor-daftar">
            {r.kontrak.daftar.map((k) => (
              <li key={k.id}>
                <span>
                  <strong>{k.namaPenghuni}</strong>
                  <small>
                    <Kamar kode={k.kodeKamar} />
                  </small>
                </span>
                <span className="dasbor-daftar__nilai">
                  {tglPendek(k.tanggalSelesai)}
                  <small>{k.sisaHari === 0 ? 'hari ini' : `${k.sisaHari} hari lagi`}</small>
                  <Aksi ke="/kos" label="Kelola kontrak" tampil={izin.tindakan} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {adaTiket ? (
        <div className="dasbor-grup">
          <h3 className="dasbor-subjudul">Tiket terlambat ({r.tiketTerlambat})</h3>
          <Aksi ke="/notifikasi?tab=perbaikan" label="Buka perbaikan" tampil={izin.tindakan} />
        </div>
      ) : null}

      {adaKosong ? (
        <div className="dasbor-grup">
          <h3 className="dasbor-subjudul">Kamar kosong lama ({r.kamarKosongLama.jumlah})</h3>
          <ul className="dasbor-daftar">
            {r.kamarKosongLama.daftar.map((k) => (
              <li key={k.id}>
                <span>
                  <strong>Kamar {k.kode}</strong>
                  <small>Kosong {k.hariKosong} hari</small>
                </span>
                <span className="dasbor-daftar__nilai">
                  <Aksi ke="/kos" label="Buka kamar" tampil={izin.tindakan} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
