import { Link } from 'react-router-dom'
import { formatRupiah } from '../../lib/format'
import { formatSingkat, persen } from './hitung'
import { useDasbor } from './hooks'
import { tautanPengingat } from './pesan'
import { namaBulan, tglPendek } from './tanggal'
import type { DataDasbor } from './tipe'
import './dasbor.css'

interface PropsKartu {
  judul: string
  nilai: string
  catatan?: string
  nada?: 'baik' | 'awas'
}

function Kartu({ judul, nilai, catatan, nada }: PropsKartu) {
  return (
    <div className={`dasbor-kartu${nada ? ` dasbor-kartu--${nada}` : ''}`}>
      <span className="dasbor-kartu__judul">{judul}</span>
      <strong className="dasbor-kartu__nilai">{nilai}</strong>
      {catatan ? <span className="dasbor-kartu__catatan">{catatan}</span> : null}
    </div>
  )
}

function TrenPemasukan({ tren }: { tren: DataDasbor['tren'] }) {
  const puncak = Math.max(0, ...tren.map((t) => t.jumlah))
  return (
    <div className="dasbor-tren" role="img" aria-label={`Pemasukan ${tren.length} bulan terakhir`}>
      {tren.map((t) => {
        const tinggi = t.jumlah > 0 && puncak > 0 ? Math.max(4, Math.round((t.jumlah / puncak) * 100)) : 0
        return (
          <div key={t.bulan} className="dasbor-tren__kolom" title={`${namaBulan(t.bulan)}: ${formatRupiah(t.jumlah)}`}>
            <span className="dasbor-tren__nilai">{t.jumlah > 0 ? formatSingkat(t.jumlah) : '-'}</span>
            <div className="dasbor-tren__batang">
              <div className="dasbor-tren__isi" style={{ height: `${tinggi}%` }} />
            </div>
            <span className="dasbor-tren__label">{t.label}</span>
          </div>
        )
      })}
    </div>
  )
}

function labelKamar(kode: string | null): string {
  return kode ? `Kamar ${kode}` : 'Tanpa kamar'
}

/** Dasbor pemilik di Beranda. Tidak menampilkan apa pun untuk pengguna yang bukan pemilik kos. */
export default function Dasbor() {
  const { data, loading, error } = useDasbor()

  if (loading) return <p className="dasbor-info">Memuat dasbor...</p>
  if (error) return <p className="alert alert--error">{error}</p>
  if (!data) return null

  const { kamar } = data
  if (kamar.total === 0) {
    return (
      <section className="dasbor">
        <p className="dasbor-info">
          Belum ada kamar di {data.namaKos}. Mulai dengan menambah kamar di <Link to="/kos">Kos</Link>.
        </p>
      </section>
    )
  }

  const persenTerkumpul = persen(data.terkumpulBulanIni, data.ditagihBulanIni)
  const sisaTelat = data.jumlahTelat - data.telat.length
  const perluPerhatian = data.telat.length > 0 || data.kontrakBerakhir.length > 0 || data.perbaikan.length > 0

  return (
    <section className="dasbor" aria-label={`Dasbor ${data.namaKos}`}>
      <div className="dasbor-kartu-grid">
        <Kartu
          judul="Okupansi"
          nilai={`${kamar.okupansiPersen}%`}
          catatan={`${kamar.terisi} terisi, ${kamar.kosong} kosong${kamar.perawatan > 0 ? `, ${kamar.perawatan} perawatan` : ''}`}
        />
        <Kartu judul="Penghuni aktif" nilai={String(data.penghuniAktif)} catatan={`${kamar.total} kamar`} />
        <Kartu
          judul={`Terkumpul ${namaBulan(data.bulan)}`}
          nilai={formatRupiah(data.terkumpulBulanIni)}
          catatan={
            data.ditagihBulanIni > 0
              ? `${persenTerkumpul}% dari ${formatRupiah(data.ditagihBulanIni)}`
              : 'Belum ada tagihan bulan ini'
          }
        />
        <Kartu
          judul="Tunggakan"
          nilai={formatRupiah(data.tunggakanTotal)}
          catatan={data.jumlahTelat > 0 ? `${data.jumlahTelat} tagihan telat` : 'Tidak ada yang telat'}
          nada={data.jumlahTelat > 0 ? 'awas' : 'baik'}
        />
      </div>

      <div className="dasbor-blok">
        <h2 className="dasbor-judul">Pemasukan 6 bulan terakhir</h2>
        <TrenPemasukan tren={data.tren} />
      </div>

      <div className="dasbor-blok">
        <h2 className="dasbor-judul">Perlu perhatian</h2>
        {!perluPerhatian ? <p className="dasbor-info">Semua beres. Tidak ada yang perlu ditindak.</p> : null}

        {data.telat.length > 0 ? (
          <div className="dasbor-grup">
            <h3 className="dasbor-subjudul">
              Tagihan telat <Link to="/tagihan">Lihat semua</Link>
            </h3>
            <ul className="dasbor-daftar">
              {data.telat.map((t) => {
                const tautanWa = tautanPengingat(t, data.namaKos)
                return (
                  <li key={t.id}>
                    <span>
                      <strong>{t.namaPenghuni}</strong>
                      <small>
                        {labelKamar(t.kodeKamar)}, telat {t.hariTelat} hari
                      </small>
                    </span>
                    <span className="dasbor-daftar__nilai dasbor-daftar__nilai--awas">
                      {formatRupiah(t.sisa)}
                      {tautanWa ? (
                        <a className="dasbor-wa" href={tautanWa} target="_blank" rel="noopener noreferrer">
                          Ingatkan via WA
                        </a>
                      ) : (
                        <small>Nomor HP belum ada</small>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
            {sisaTelat > 0 ? <p className="dasbor-info">dan {sisaTelat} tagihan telat lainnya</p> : null}
          </div>
        ) : null}

        {data.kontrakBerakhir.length > 0 ? (
          <div className="dasbor-grup">
            <h3 className="dasbor-subjudul">
              Kontrak segera berakhir <Link to="/kos">Kelola</Link>
            </h3>
            <ul className="dasbor-daftar">
              {data.kontrakBerakhir.map((k) => (
                <li key={k.id}>
                  <span>
                    <strong>{k.namaPenghuni}</strong>
                    <small>{labelKamar(k.kodeKamar)}</small>
                  </span>
                  <span className="dasbor-daftar__nilai">
                    {tglPendek(k.tanggalSelesai)}
                    <small>{k.sisaHari === 0 ? 'hari ini' : `${k.sisaHari} hari lagi`}</small>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {data.perbaikan.length > 0 ? (
          <div className="dasbor-grup">
            <h3 className="dasbor-subjudul">
              Perbaikan terbuka ({data.jumlahPerbaikanTerbuka}) <Link to="/notifikasi">Buka</Link>
            </h3>
            <ul className="dasbor-daftar">
              {data.perbaikan.map((r) => (
                <li key={r.id}>
                  <span>
                    <strong>{r.judul}</strong>
                    <small>
                      {labelKamar(r.kodeKamar)}, {r.status}
                    </small>
                  </span>
                  <span className={`dasbor-label dasbor-label--${r.prioritas}`}>{r.prioritas}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  )
}
